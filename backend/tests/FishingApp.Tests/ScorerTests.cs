using System.Text.Json;
using FishingApp.Api.Data;
using FishingApp.Api.Forecast;
using FishingApp.Api.Scoring;

namespace FishingApp.Tests;

public class ScorerTests
{
    static readonly Limits Limits = new(MaxWindKmh: 25, MaxWaveM: 1.0);
    // An east-facing beach, like most of the Hurghada coast.
    static readonly Spot Beach = new() { Type = SpotType.Shore, ShoreFacingDeg = 90 };

    static HourlyPoint Hour(DateTimeOffset t, double wind = 10, double dir = 270, double? wave = 0.3, double pressure = 1013) =>
        new(t, 24, pressure, wind, dir, wind + 5, 0, 10, wave, 0, 4, 0.1, 0, 6, 24, 0.1, 0.5, 180);

    static readonly DateTimeOffset Noon = new(2026, 12, 11, 10, 0, 0, TimeSpan.Zero); // 12:00 Cairo
    static readonly List<SunDay> Sun = [new(new DateOnly(2026, 12, 11), Noon.AddHours(-5), Noon.AddHours(5))];

    [Theory]
    [InlineData(90, WindRelation.Onshore)]   // wind from the east hits an east-facing beach
    [InlineData(270, WindRelation.Offshore)] // wind from the west blows off the land
    [InlineData(0, WindRelation.Cross)]
    [InlineData(130, WindRelation.Onshore)]
    [InlineData(230, WindRelation.Offshore)]
    public void Wind_relative_to_shore(double windFrom, WindRelation expected) =>
        Assert.Equal(expected, WindowScorer.Relation(windFrom, 90, SpotType.Shore));

    [Fact]
    public void Boat_spots_have_no_shore_relation() =>
        Assert.Equal(WindRelation.None, WindowScorer.Relation(90, 90, SpotType.Boat));

    [Fact]
    public void Wind_over_limit_scores_1_and_says_why()
    {
        var s = WindowScorer.Score(Hour(Noon, wind: 30), 0, Beach, Limits, Sun);
        Assert.Equal(1, s.Score);
        Assert.True(s.OverLimit);
        var r = Assert.Single(s.Reasons, r => r.Code == "wind_over_limit");
        Assert.Equal(30, r.Values!["wind"]);
        Assert.Equal(25, r.Values!["limit"]);
    }

    [Fact]
    public void Waves_over_limit_scores_1()
    {
        var s = WindowScorer.Score(Hour(Noon, wind: 5, wave: 1.4), 0, Beach, Limits, Sun);
        Assert.Equal(1, s.Score);
        Assert.Contains(s.Reasons, r => r.Code == "waves_over_limit");
    }

    [Fact]
    public void Calm_offshore_stable_at_dawn_is_5()
    {
        var dawn = Noon.AddHours(-5).AddMinutes(-30); // the hour row centred on sunrise
        var s = WindowScorer.Score(Hour(dawn, wind: 8, dir: 270), 0.2, Beach, Limits, Sun);
        Assert.Equal(5, s.Score);
        Assert.Contains(s.Reasons, r => r.Code == "dawn");
        Assert.Contains(s.Reasons, r => r.Code == "wind_offshore");
        Assert.Contains(s.Reasons, r => r.Code == "pressure_stable");
    }

    [Fact]
    public void Wave_over_limit_reason_keeps_two_decimals()
    {
        var s = WindowScorer.Score(Hour(Noon, wind: 5, wave: 1.04), 0, Beach, Limits, Sun);
        Assert.Equal(1.04, s.Reasons.Single(r => r.Code == "waves_over_limit").Values!["wave"]);
    }

    [Fact]
    public void Calm_stable_night_hour_is_4_not_5()
    {
        var night = Noon.AddHours(10); // 22:00 Cairo, far from sunrise and sunset
        var s = WindowScorer.Score(Hour(night, wind: 8, dir: 0), 0.2, Beach, Limits, Sun); // cross-shore
        Assert.Equal(4, s.Score);
    }

    [Fact]
    public void Strong_onshore_wind_pulls_the_score_down()
    {
        var onshore = WindowScorer.Score(Hour(Noon, wind: 18, dir: 90, wave: 0.6), 0, Beach, Limits, Sun);
        var offshore = WindowScorer.Score(Hour(Noon, wind: 18, dir: 270, wave: 0.6), 0, Beach, Limits, Sun);
        Assert.Contains(onshore.Reasons, r => r.Code == "wind_onshore");
        Assert.True(onshore.Score < offshore.Score);
    }

    [Fact]
    public void Missing_marine_data_is_reported_not_fatal()
    {
        var s = WindowScorer.Score(Hour(Noon, wave: null), 0, Beach, Limits, Sun);
        Assert.Contains(s.Reasons, r => r.Code == "no_marine_data");
        Assert.InRange(s.Score, 2, 5);
    }

    [Fact]
    public void Outlook_finds_the_dawn_window_and_groups_by_Cairo_day()
    {
        var start = new DateTimeOffset(2026, 12, 10, 22, 0, 0, TimeSpan.Zero); // 00:00 Cairo on the 11th
        var hours = Enumerable.Range(0, 48).Select(i => Hour(start.AddHours(i), wind: 8, dir: 270)).ToList();
        var sun = new List<SunDay>
        {
            new(new DateOnly(2026, 12, 11), new(2026, 12, 11, 4, 20, 0, TimeSpan.Zero), new(2026, 12, 11, 14, 50, 0, TimeSpan.Zero)),
            new(new DateOnly(2026, 12, 12), new(2026, 12, 12, 4, 21, 0, TimeSpan.Zero), new(2026, 12, 12, 14, 50, 0, TimeSpan.Zero)),
        };
        var f = new CellForecast(27.2, 33.8, hours, sun);
        var scored = WindowScorer.ScoreAll(f, Beach, Limits);
        var days = WindowScorer.Outlook(scored, sun, now: start, dayCount: 2);

        Assert.Equal(2, days.Count);
        Assert.Equal(new DateOnly(2026, 12, 11), days[0].Date);
        Assert.Equal("firm", days[0].Confidence);
        Assert.Equal(5, days[0].BestScore);
        Assert.Contains(days[0].Windows, w => w.Start <= sun[0].Sunrise && w.End >= sun[0].Sunrise && w.Score == 5);
    }

    [Fact]
    public void Parses_open_meteo_unixtime_json()
    {
        const string weather = """
        {"hourly":{"time":[1765411200,1765414800],"temperature_2m":[22.1,21.8],"pressure_msl":[1014.2,1014.0],
          "wind_speed_10m":[14.3,null],"wind_direction_10m":[340,335],"wind_gusts_10m":[22.0,20.1],
          "precipitation":[0,0],"cloud_cover":[5,0]},
         "daily":{"time":[1765411200],"sunrise":[1765426020],"sunset":[1765463400]}}
        """;
        const string marine = """
        {"hourly":{"time":[1765414800],"wave_height":[0.42],"sea_surface_temperature":[24.6]}}
        """;
        using var w = JsonDocument.Parse(weather);
        using var m = JsonDocument.Parse(marine);
        var f = OpenMeteoClient.Parse(27.2, 33.8, w.RootElement, m.RootElement);

        Assert.Equal(2, f.Hours.Count);
        Assert.Equal(14.3, f.Hours[0].WindKmh);
        Assert.Null(f.Hours[1].WindKmh);
        Assert.Null(f.Hours[0].WaveM);
        Assert.Equal(0.42, f.Hours[1].WaveM);
        Assert.Equal(24.6, f.Hours[1].SeaTempC);
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1765426020), f.Days[0].Sunrise);
    }

    [Fact]
    public void Days_after_the_third_are_early_guesses()
    {
        var start = new DateTimeOffset(2026, 12, 10, 22, 0, 0, TimeSpan.Zero);
        var hours = Enumerable.Range(0, 24 * 10).Select(i => Hour(start.AddHours(i))).ToList();
        var f = new CellForecast(27.2, 33.8, hours, []);
        var days = WindowScorer.Outlook(WindowScorer.ScoreAll(f, Beach, Limits), [], now: start);
        Assert.Equal(10, days.Count);
        Assert.Equal(new[] { "firm", "firm", "firm" }, days.Take(3).Select(d => d.Confidence));
        Assert.All(days.Skip(3), d => Assert.Equal("early", d.Confidence));
        Assert.Equal(Enumerable.Range(1, 10), days.Select(d => d.DayNumber));
    }

    [Theory]
    [InlineData(27.2579, 33.8116, "27.3_33.8")]
    [InlineData(27.04, 33.95, "27.0_34.0")]
    public void Cells_round_to_a_tenth_of_a_degree(double lat, double lon, string id) =>
        Assert.Equal(id, Cells.For(lat, lon).Id);
}
