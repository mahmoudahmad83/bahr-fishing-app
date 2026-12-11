using System.Globalization;
using System.Text.Json;

namespace FishingApp.Api.Forecast;

public interface IForecastProvider
{
    Task<CellForecast> FetchAsync(double lat, double lon, CancellationToken ct);
}

/// <summary>
/// Free Open-Meteo weather + marine APIs (no key, non-commercial use, CC BY 4.0: the app credits Open-Meteo).
/// Times are requested as unix seconds in UTC so daylight saving in Egypt never shifts an hour.
/// </summary>
public class OpenMeteoClient(HttpClient http, IConfiguration config) : IForecastProvider
{
    const string WeatherVars = "temperature_2m,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,cloud_cover";
    const string MarineVars = "wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period,sea_surface_temperature,sea_level_height_msl,ocean_current_velocity,ocean_current_direction";

    string WeatherBase => config["OpenMeteo:WeatherUrl"] ?? "https://api.open-meteo.com/v1/forecast";
    string MarineBase => config["OpenMeteo:MarineUrl"] ?? "https://marine-api.open-meteo.com/v1/marine";

    /// <summary>Days of forecast to ask for. Open-Meteo's weather API serves up to 16.</summary>
    int Days => Math.Clamp(config.GetValue("Forecast:Days", 10), 1, 16);

    public async Task<CellForecast> FetchAsync(double lat, double lon, CancellationToken ct)
    {
        var pos = string.Create(CultureInfo.InvariantCulture, $"latitude={lat}&longitude={lon}");
        string Common(int days) => $"timezone=GMT&timeformat=unixtime&past_days=1&forecast_days={days}";

        var weatherTask = http.GetStringAsync(
            $"{WeatherBase}?{pos}&hourly={WeatherVars}&daily=sunrise,sunset&wind_speed_unit=kmh&{Common(Days)}", ct);

        // cell_selection=sea picks the nearest sea grid point, so a cell centre on land still gets waves.
        // The marine docs list wave, current and sea-temperature models with 10 to 16 days, but the
        // forecast_days parameter there is described as "up to 8 days". Ask for the full range and fall
        // back to 8 days if the API refuses; hours it doesn't cover simply have no wave data.
        string? marineJson = null;
        foreach (var days in new[] { Days, Math.Min(Days, 8) }.Distinct())
        {
            marineJson = await GetOptionalAsync($"{MarineBase}?{pos}&hourly={MarineVars}&cell_selection=sea&{Common(days)}", ct);
            if (marineJson is not null) break;
        }

        using var weather = JsonDocument.Parse(await weatherTask);
        using var marine = marineJson is null ? null : JsonDocument.Parse(marineJson);

        return Parse(lat, lon, weather.RootElement, marine?.RootElement);
    }

    async Task<string?> GetOptionalAsync(string url, CancellationToken ct)
    {
        // Marine data is a nice-to-have; if it fails we still show wind and weather.
        try { return await http.GetStringAsync(url, ct); }
        catch (HttpRequestException) { return null; }
    }

    public static CellForecast Parse(double lat, double lon, JsonElement weather, JsonElement? marine)
    {
        var wh = weather.GetProperty("hourly");
        var times = wh.GetProperty("time").EnumerateArray().Select(t => t.GetInt64()).ToList();

        var marineByTime = new Dictionary<long, int>();
        JsonElement mh = default;
        if (marine is { } m && m.TryGetProperty("hourly", out mh))
        {
            var i = 0;
            foreach (var t in mh.GetProperty("time").EnumerateArray()) marineByTime[t.GetInt64()] = i++;
        }

        double? W(string name, int i) => Num(wh, name, i);
        double? M(string name, long t) =>
            marineByTime.TryGetValue(t, out var i) ? Num(mh, name, i) : null;

        var hours = new List<HourlyPoint>(times.Count);
        for (var i = 0; i < times.Count; i++)
        {
            var t = times[i];
            hours.Add(new HourlyPoint(
                DateTimeOffset.FromUnixTimeSeconds(t),
                W("temperature_2m", i), W("pressure_msl", i), W("wind_speed_10m", i), W("wind_direction_10m", i),
                W("wind_gusts_10m", i), W("precipitation", i), W("cloud_cover", i),
                M("wave_height", t), M("wave_direction", t), M("wave_period", t),
                M("swell_wave_height", t), M("swell_wave_direction", t), M("swell_wave_period", t),
                M("sea_surface_temperature", t), M("sea_level_height_msl", t),
                M("ocean_current_velocity", t), M("ocean_current_direction", t)));
        }

        var days = new List<SunDay>();
        if (weather.TryGetProperty("daily", out var d))
        {
            var dt = d.GetProperty("time").EnumerateArray().ToList();
            for (var i = 0; i < dt.Count; i++)
            {
                var date = DateOnly.FromDateTime(DateTimeOffset.FromUnixTimeSeconds(dt[i].GetInt64()).UtcDateTime);
                days.Add(new SunDay(date, Unix(d, "sunrise", i), Unix(d, "sunset", i)));
            }
        }

        return new CellForecast(lat, lon, hours, days);
    }

    static double? Num(JsonElement hourly, string name, int i)
    {
        if (!hourly.TryGetProperty(name, out var arr) || i >= arr.GetArrayLength()) return null;
        var v = arr[i];
        return v.ValueKind == JsonValueKind.Number ? v.GetDouble() : null;
    }

    static DateTimeOffset? Unix(JsonElement daily, string name, int i)
    {
        var v = Num(daily, name, i);
        return v is null ? null : DateTimeOffset.FromUnixTimeSeconds((long)v.Value);
    }
}
