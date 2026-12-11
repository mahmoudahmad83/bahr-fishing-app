namespace FishingApp.Api.Forecast;

/// <summary>One forecast hour. All times are UTC; speeds km/h; heights metres; temperatures °C.</summary>
public record HourlyPoint(
    DateTimeOffset Time,
    double? AirTempC,
    double? PressureHpa,
    double? WindKmh,
    double? WindFromDeg,
    double? GustKmh,
    double? PrecipMm,
    double? CloudPct,
    double? WaveM,
    double? WaveFromDeg,
    double? WavePeriodS,
    double? SwellM,
    double? SwellFromDeg,
    double? SwellPeriodS,
    double? SeaTempC,
    double? SeaLevelM,
    double? CurrentKmh,
    double? CurrentToDeg);

public record SunDay(DateOnly Date, DateTimeOffset? Sunrise, DateTimeOffset? Sunset);

public record CellForecast(double Lat, double Lon, List<HourlyPoint> Hours, List<SunDay> Days);

public static class Cells
{
    /// <summary>Rounds a position to the 0.1° grid used for caching (about 11 km).</summary>
    public static (string Id, double Lat, double Lon) For(double lat, double lon)
    {
        var rlat = Math.Round(lat, 1, MidpointRounding.AwayFromZero);
        var rlon = Math.Round(lon, 1, MidpointRounding.AwayFromZero);
        return (FormattableString.Invariant($"{rlat:0.0}_{rlon:0.0}"), rlat, rlon);
    }
}
