using FishingApp.Api.Data;
using FishingApp.Api.Scoring;

namespace FishingApp.Api.Endpoints;

public record MeDto(string Email, string DisplayName, string Language, string Units, double MaxWindKmh, double MaxWaveM);
public record UpdateMeRequest(string? DisplayName, string? Language, string? Units, double? MaxWindKmh, double? MaxWaveM);

public record SpotDto(Guid Id, string Name, double Lat, double Lon, SpotType Type, int? ShoreFacingDeg, bool IsPrivate,
    string? Notes, bool IsMine, string? OwnerName)
{
    public static SpotDto From(Spot s, string currentUserId) => new(s.Id, s.Name, s.Location.Y, s.Location.X, s.Type,
        s.ShoreFacingDeg, s.IsPrivate, s.Notes, s.UserId == currentUserId, s.User?.DisplayName);
}

public record SaveSpotRequest(string Name, double Lat, double Lon, SpotType Type, int? ShoreFacingDeg, bool IsPrivate, string? Notes);

public record ConditionsDto(
    SpotDto Spot,
    string CellId,
    DateTimeOffset FetchedAt,
    bool Stale,
    Limits Limits,
    ScoredHour? Now,
    List<ScoredHour> Hours,
    List<DayOutlook> Days,
    string Attribution);

public record CatchDto(Guid Id, Guid? SpotId, string? SpotName, DateTimeOffset CaughtAt, double Lat, double Lon,
    int? SpeciesId, string? SpeciesEn, string? SpeciesAr, double? LengthCm, double? WeightKg, string? BaitOrMethod,
    bool Released, bool HasPhoto, string? Notes, ScoredHour? Conditions);

public record SaveCatchRequest(Guid? SpotId, DateTimeOffset? CaughtAt, double? Lat, double? Lon, int? SpeciesId,
    double? LengthCm, double? WeightKg, string? BaitOrMethod, bool Released, string? Notes);

public static class Validate
{
    public static Dictionary<string, string[]>? Spot(SaveSpotRequest r)
    {
        var e = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(r.Name) || r.Name.Length > 100) e["name"] = ["Name is required (max 100 characters)."];
        if (r.Lat is < -90 or > 90 || r.Lon is < -180 or > 180) e["position"] = ["Position is out of range."];
        if (r.ShoreFacingDeg is < 0 or > 359) e["shoreFacingDeg"] = ["Shore facing must be 0 to 359 degrees."];
        if (r.Type != SpotType.Boat && r.ShoreFacingDeg is null) e["shoreFacingDeg"] = ["Shore and pier spots need the direction the shore faces."];
        if (r.Notes?.Length > 2000) e["notes"] = ["Notes are too long."];
        return e.Count == 0 ? null : e;
    }

    public static Dictionary<string, string[]>? Catch(SaveCatchRequest r)
    {
        var e = new Dictionary<string, string[]>();
        if (r.Lat is < -90 or > 90 || r.Lon is < -180 or > 180) e["position"] = ["Position is out of range."];
        if ((r.Lat is null) != (r.Lon is null)) e["position"] = ["Send both lat and lon, or neither."];
        if (r.LengthCm is < 0 or > 500) e["lengthCm"] = ["Length must be 0 to 500 cm."];
        if (r.WeightKg is < 0 or > 500) e["weightKg"] = ["Weight must be 0 to 500 kg."];
        if (r.BaitOrMethod?.Length > 200) e["baitOrMethod"] = ["Bait or method is too long."];
        if (r.Notes?.Length > 2000) e["notes"] = ["Notes are too long."];
        if (r.CaughtAt > DateTimeOffset.UtcNow.AddHours(1)) e["caughtAt"] = ["Catch time is in the future."];
        return e.Count == 0 ? null : e;
    }
}
