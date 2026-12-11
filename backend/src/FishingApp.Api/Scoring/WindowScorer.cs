using FishingApp.Api.Data;
using FishingApp.Api.Forecast;

namespace FishingApp.Api.Scoring;

public enum WindRelation { None, Onshore, Offshore, Cross }

/// <summary>
/// A reason the app shows next to a score. Code + values instead of text so the app can write it in Arabic or English.
/// Kind is "good", "bad" or "info".
/// </summary>
public record Reason(string Code, string Kind, Dictionary<string, double>? Values = null);

public record ScoredHour(
    HourlyPoint Hour,
    WindRelation WindRelation,
    double? PressureChange3h,
    bool OverLimit,
    int Score,
    List<Reason> Reasons);

public record Window(DateTimeOffset Start, DateTimeOffset End, int Score, List<Reason> Reasons);

/// <summary>How far to trust a day: "firm" for today and the next 2 days, "early" beyond that.</summary>
public record DayOutlook(DateOnly Date, int DayNumber, string Confidence, DateTimeOffset? Sunrise, DateTimeOffset? Sunset,
    int BestScore, DateTimeOffset? BestHour, List<Window> Windows);

public record Limits(double MaxWindKmh, double MaxWaveM)
{
    public static Limits For(AppUser u) => new(u.MaxWindKmh, u.MaxWaveM);
}

/// <summary>
/// Rule-based fishing-window score, 1 to 5. Deliberately simple so every point can be explained.
/// It is guidance only and never means "safe to go".
/// </summary>
public static class WindowScorer
{
    public static readonly TimeZoneInfo Cairo = TimeZoneInfo.FindSystemTimeZoneById("Africa/Cairo");

    public static WindRelation Relation(double? windFromDeg, int? shoreFacingDeg, SpotType type)
    {
        if (windFromDeg is null || shoreFacingDeg is null || type == SpotType.Boat) return WindRelation.None;
        var diff = AngleDiff(windFromDeg.Value, shoreFacingDeg.Value);
        // Shore faces the sea at F. Wind coming FROM the sea (≈F) is onshore; from the land (≈F+180) is offshore.
        return diff <= 45 ? WindRelation.Onshore : diff >= 135 ? WindRelation.Offshore : WindRelation.Cross;
    }

    public static double AngleDiff(double a, double b)
    {
        var d = Math.Abs(((a - b) % 360 + 360) % 360);
        return d > 180 ? 360 - d : d;
    }

    public static List<ScoredHour> ScoreAll(CellForecast f, Spot spot, Limits limits)
    {
        var result = new List<ScoredHour>(f.Hours.Count);
        for (var i = 0; i < f.Hours.Count; i++)
        {
            var h = f.Hours[i];
            double? p3 = i >= 3 && h.PressureHpa is { } p && f.Hours[i - 3].PressureHpa is { } p0 ? Math.Round(p - p0, 1) : null;
            result.Add(Score(h, p3, spot, limits, f.Days));
        }
        return result;
    }

    public static ScoredHour Score(HourlyPoint h, double? pressureChange3h, Spot spot, Limits limits, IReadOnlyList<SunDay> days)
    {
        var reasons = new List<Reason>();
        double s = 3;
        var over = false;
        var rel = Relation(h.WindFromDeg, spot.ShoreFacingDeg, spot.Type);

        if (h.WindKmh is { } wind)
        {
            if (wind > limits.MaxWindKmh)
            {
                over = true;
                reasons.Add(new("wind_over_limit", "bad", new() { ["wind"] = R(wind), ["limit"] = limits.MaxWindKmh }));
            }
            else if (wind > 0.8 * limits.MaxWindKmh)
            {
                s -= 1;
                reasons.Add(new("wind_near_limit", "bad", new() { ["wind"] = R(wind), ["limit"] = limits.MaxWindKmh }));
            }

            if (h.GustKmh is { } gust && gust > Math.Max(1.5 * limits.MaxWindKmh, wind + 15))
            {
                s -= 0.5;
                reasons.Add(new("gusts_strong", "bad", new() { ["gust"] = R(gust) }));
            }

            switch (rel)
            {
                case WindRelation.Offshore when !over:
                    s += 0.5;
                    reasons.Add(new("wind_offshore", "good", new() { ["wind"] = R(wind) }));
                    break;
                case WindRelation.Onshore when wind > 0.5 * limits.MaxWindKmh:
                    s -= 1;
                    reasons.Add(new("wind_onshore", "bad", new() { ["wind"] = R(wind) }));
                    break;
                case WindRelation.Onshore:
                    reasons.Add(new("wind_onshore_light", "info", new() { ["wind"] = R(wind) }));
                    break;
                case WindRelation.Cross:
                    reasons.Add(new("wind_cross", "info", new() { ["wind"] = R(wind) }));
                    break;
            }
        }

        if (h.WaveM is { } wave)
        {
            if (wave > limits.MaxWaveM)
            {
                over = true;
                reasons.Add(new("waves_over_limit", "bad", new() { ["wave"] = R(wave, 2), ["limit"] = limits.MaxWaveM }));
            }
            else if (wave <= 0.5 * limits.MaxWaveM)
            {
                reasons.Add(new("waves_low", "good", new() { ["wave"] = R(wave, 1) }));
            }
        }
        else
        {
            reasons.Add(new("no_marine_data", "info"));
        }

        if (!over && h.WindKmh is { } w2 && w2 <= 0.5 * limits.MaxWindKmh && (h.WaveM is null || h.WaveM <= 0.5 * limits.MaxWaveM))
        {
            s += 1;
            reasons.Add(new("calm", "good", new() { ["wind"] = R(w2) }));
        }

        if (pressureChange3h is { } dp)
        {
            if (dp <= -1)
            {
                s += 0.5;
                reasons.Add(new("pressure_falling", "good", new() { ["change"] = dp }));
            }
            else if (dp < 1)
            {
                s += 0.5;
                reasons.Add(new("pressure_stable", "good", new() { ["change"] = dp }));
            }
            else if (dp >= 2)
            {
                s -= 0.5;
                reasons.Add(new("pressure_rising_fast", "bad", new() { ["change"] = dp }));
            }
            else
            {
                reasons.Add(new("pressure_rising", "info", new() { ["change"] = dp }));
            }
        }

        var light = LightPhase(h.Time, days);
        if (light is not null)
        {
            s += 1;
            reasons.Add(new(light, "good"));
        }

        // Round down: half points only count when another reason backs them up, so a 5 needs calm sea
        // plus dawn, dusk or an offshore wind, and calm night hours top out at 4.
        var score = over ? 1 : (int)Math.Clamp(Math.Floor(s), 1, 5);
        return new ScoredHour(h, rel, pressureChange3h, over, score, reasons);
    }

    /// <summary>"dawn" within 90 min of sunrise, "dusk" within 90 min of sunset, else null.</summary>
    static string? LightPhase(DateTimeOffset t, IReadOnlyList<SunDay> days)
    {
        // The hour row covers t..t+1h; measure from its middle.
        var mid = t.AddMinutes(30);
        foreach (var d in days)
        {
            if (d.Sunrise is { } sr && Math.Abs((mid - sr).TotalMinutes) <= 90) return "dawn";
            if (d.Sunset is { } ss && Math.Abs((mid - ss).TotalMinutes) <= 90) return "dusk";
        }
        return null;
    }

    /// <summary>Days 1 to 3 (today and the next two) are the reliable range; later days are early guesses.</summary>
    public const int FirmDays = 3;

    /// <summary>Best windows (runs of hours scoring 4+) per Cairo local day, up to 10 days from today.</summary>
    public static List<DayOutlook> Outlook(IReadOnlyList<ScoredHour> hours, IReadOnlyList<SunDay> days, DateTimeOffset now, int dayCount = 10)
    {
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now, Cairo).DateTime);
        var result = new List<DayOutlook>();
        for (var k = 0; k < dayCount; k++)
        {
            var date = today.AddDays(k);
            var dayHours = hours
                .Where(h => h.Hour.Time.AddHours(1) > now && LocalDate(h.Hour.Time) == date)
                .OrderBy(h => h.Hour.Time)
                .ToList();
            if (dayHours.Count == 0) continue;

            var windows = new List<Window>();
            List<ScoredHour>? run = null;
            foreach (var h in dayHours.Append(null))
            {
                if (h is { Score: >= 4 } && (run is null || h.Hour.Time == run[^1].Hour.Time.AddHours(1)))
                {
                    (run ??= []).Add(h);
                    continue;
                }
                if (run is not null)
                {
                    var best = run.MaxBy(r => r.Score)!;
                    windows.Add(new Window(run[0].Hour.Time, run[^1].Hour.Time.AddHours(1), best.Score, best.Reasons));
                    run = h is { Score: >= 4 } ? [h] : null;
                }
            }

            var top = dayHours.MaxBy(h => h.Score)!;
            var sun = days.FirstOrDefault(d => d.Sunrise is { } sr && LocalDate(sr) == date);
            result.Add(new DayOutlook(date, k + 1, k < FirmDays ? "firm" : "early", sun?.Sunrise, sun?.Sunset, top.Score, top.Hour.Time,
                windows.OrderByDescending(w => w.Score).ThenBy(w => w.Start).Take(3).OrderBy(w => w.Start).ToList()));
        }
        return result;
    }

    static DateOnly LocalDate(DateTimeOffset t) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(t, Cairo).DateTime);
    static double R(double v, int digits = 0) => Math.Round(v, digits, MidpointRounding.AwayFromZero);
}
