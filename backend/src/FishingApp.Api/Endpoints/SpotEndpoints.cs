using System.Security.Claims;
using FishingApp.Api.Data;
using FishingApp.Api.Forecast;
using FishingApp.Api.Scoring;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace FishingApp.Api.Endpoints;

public static class SpotEndpoints
{
    public const string Attribution = "Weather and marine data by Open-Meteo.com (CC BY 4.0)";
    static readonly GeometryFactory Geo = NetTopologySuite.NtsGeometryServices.Instance.CreateGeometryFactory(4326);

    public static Point ToPoint(double lat, double lon) => Geo.CreatePoint(new Coordinate(lon, lat));

    public static void MapSpots(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/spots").RequireAuthorization();

        // Your own spots plus spots your friends on this server marked as shared.
        g.MapGet("/", async (ClaimsPrincipal p, UserManager<AppUser> users, AppDbContext db) =>
        {
            var uid = users.GetUserId(p)!;
            var spots = await db.Spots.AsNoTracking().Include(s => s.User)
                .Where(s => s.UserId == uid || !s.IsPrivate)
                .OrderBy(s => s.Name).ToListAsync();
            return Results.Ok(spots.Select(s => SpotDto.From(s, uid)));
        });

        g.MapPost("/", async (SaveSpotRequest r, ClaimsPrincipal p, UserManager<AppUser> users, AppDbContext db) =>
        {
            if (Validate.Spot(r) is { } errors) return Results.ValidationProblem(errors);
            var uid = users.GetUserId(p)!;
            var spot = new Spot { UserId = uid };
            Apply(spot, r);
            db.Spots.Add(spot);
            await db.SaveChangesAsync();
            return Results.Created($"/spots/{spot.Id}", SpotDto.From(spot, uid));
        });

        g.MapPut("/{id:guid}", async (Guid id, SaveSpotRequest r, ClaimsPrincipal p, UserManager<AppUser> users, AppDbContext db) =>
        {
            if (Validate.Spot(r) is { } errors) return Results.ValidationProblem(errors);
            var uid = users.GetUserId(p)!;
            var spot = await db.Spots.FirstOrDefaultAsync(s => s.Id == id && s.UserId == uid);
            if (spot is null) return Results.NotFound();
            Apply(spot, r);
            await db.SaveChangesAsync();
            return Results.Ok(SpotDto.From(spot, uid));
        });

        g.MapDelete("/{id:guid}", async (Guid id, ClaimsPrincipal p, UserManager<AppUser> users, AppDbContext db) =>
        {
            var uid = users.GetUserId(p)!;
            var n = await db.Spots.Where(s => s.Id == id && s.UserId == uid).ExecuteDeleteAsync();
            return n == 0 ? Results.NotFound() : Results.NoContent();
        });

        g.MapGet("/{id:guid}/conditions", async (Guid id, bool? refresh, ClaimsPrincipal p, UserManager<AppUser> users,
            AppDbContext db, ForecastService forecasts, TimeProvider clock, CancellationToken ct) =>
        {
            var user = await users.GetUserAsync(p);
            if (user is null) return Results.Unauthorized();
            var spot = await db.Spots.AsNoTracking().Include(s => s.User)
                .FirstOrDefaultAsync(s => s.Id == id && (s.UserId == user.Id || !s.IsPrivate), ct);
            if (spot is null) return Results.NotFound();

            var cell = await forecasts.GetAsync(spot.Location.Y, spot.Location.X, ct, refresh == true);
            if (cell is null)
                return Results.Problem("The forecast service could not be reached and nothing is cached yet. Try again shortly.", statusCode: 503);

            var now = clock.GetUtcNow();
            var limits = Limits.For(user);
            var scored = WindowScorer.ScoreAll(cell.Forecast, spot, limits);
            var current = scored.LastOrDefault(h => h.Hour.Time <= now);
            var upcoming = scored.Where(h => h.Hour.Time.AddHours(1) > now).ToList();
            var days = WindowScorer.Outlook(scored, cell.Forecast.Days, now);

            return Results.Ok(new ConditionsDto(SpotDto.From(spot, user.Id), cell.CellId, cell.FetchedAt, cell.Stale,
                limits, current, upcoming, days, Attribution));
        });
    }

    static void Apply(Spot s, SaveSpotRequest r)
    {
        s.Name = r.Name.Trim();
        s.Location = ToPoint(r.Lat, r.Lon);
        s.Type = r.Type;
        s.ShoreFacingDeg = r.Type == SpotType.Boat ? null : r.ShoreFacingDeg;
        s.IsPrivate = r.IsPrivate;
        s.Notes = string.IsNullOrWhiteSpace(r.Notes) ? null : r.Notes.Trim();
    }
}
