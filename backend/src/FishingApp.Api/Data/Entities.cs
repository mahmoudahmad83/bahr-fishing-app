using Microsoft.AspNetCore.Identity;
using NetTopologySuite.Geometries;

namespace FishingApp.Api.Data;

public class AppUser : IdentityUser
{
    public string DisplayName { get; set; } = "";
    /// <summary>"ar" or "en".</summary>
    public string Language { get; set; } = "ar";
    /// <summary>"kmh" or "knots". Stored values are always km/h; this is display only.</summary>
    public string Units { get; set; } = "kmh";
    /// <summary>Highest wind (km/h) this angler fishes in. Feeds the fishing-window score.</summary>
    public double MaxWindKmh { get; set; } = 25;
    /// <summary>Highest wave height (m) this angler fishes in.</summary>
    public double MaxWaveM { get; set; } = 1.0;
}

public enum SpotType { Shore, Pier, Boat }

public class Spot
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string UserId { get; set; } = "";
    public AppUser? User { get; set; }
    public string Name { get; set; } = "";
    /// <summary>WGS84 point, stored as PostGIS geography so distances are in metres.</summary>
    public Point Location { get; set; } = null!;
    public SpotType Type { get; set; }
    /// <summary>Compass bearing (0-359) the shore faces, i.e. from land out to sea. Null for boat spots.</summary>
    public int? ShoreFacingDeg { get; set; }
    /// <summary>Private spots are only visible to their owner; others are visible to every user on this server (your friends).</summary>
    public bool IsPrivate { get; set; } = true;
    public string? Notes { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class ForecastCell
{
    /// <summary>Position rounded to 0.1°, e.g. "27.2_33.8". Nearby spots share one cell.</summary>
    public string Id { get; set; } = "";
    public string Provider { get; set; } = "open-meteo";
    public DateTimeOffset FetchedAt { get; set; }
    /// <summary>Serialized <see cref="Forecast.CellForecast"/>.</summary>
    public string DataJson { get; set; } = "";
}

public class Species
{
    public int Id { get; set; }
    public string NameEn { get; set; } = "";
    public string NameAr { get; set; } = "";
    public string? ScientificName { get; set; }
}

public class Catch
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string UserId { get; set; } = "";
    public AppUser? User { get; set; }
    public Guid? SpotId { get; set; }
    public Spot? Spot { get; set; }
    public DateTimeOffset CaughtAt { get; set; }
    public Point Location { get; set; } = null!;
    public int? SpeciesId { get; set; }
    public Species? Species { get; set; }
    public double? LengthCm { get; set; }
    public double? WeightKg { get; set; }
    public string? BaitOrMethod { get; set; }
    public bool Released { get; set; }
    /// <summary>File name under the photo folder, or null.</summary>
    public string? PhotoFile { get; set; }
    public string? Notes { get; set; }
    /// <summary>Conditions at the time of the catch, kept after forecasts expire.</summary>
    public string? ConditionsJson { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
