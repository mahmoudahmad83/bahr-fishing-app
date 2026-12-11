using System.Security.Claims;
using System.Text.Json;
using FishingApp.Api.Data;
using FishingApp.Api.Forecast;
using FishingApp.Api.Scoring;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace FishingApp.Api.Endpoints;

public static class CatchEndpoints
{
    const long MaxPhotoBytes = 8 * 1024 * 1024;
    /// <summary>A catch with no spot is attached to your nearest spot within this distance.</summary>
    const double AutoAttachMetres = 300;

    public static void MapCatches(this IEndpointRouteBuilder app)
    {
        app.MapGet("/species", async (AppDbContext db) =>
            Results.Ok(await db.Species.AsNoTracking().OrderBy(s => s.Id).ToListAsync())).RequireAuthorization();

        // Catches are always private to the angler who logged them.
        var g = app.MapGroup("/catches").RequireAuthorization();

        g.MapGet("/", async (ClaimsPrincipal p, UserManager<AppUser> users, AppDbContext db) =>
        {
            var uid = users.GetUserId(p)!;
            var list = await Query(db, uid).OrderByDescending(c => c.CaughtAt).Take(500).ToListAsync();
            return Results.Ok(list.Select(ToDto));
        });

        g.MapGet("/{id:guid}", async (Guid id, ClaimsPrincipal p, UserManager<AppUser> users, AppDbContext db) =>
        {
            var c = await Query(db, users.GetUserId(p)!).FirstOrDefaultAsync(c => c.Id == id);
            return c is null ? Results.NotFound() : Results.Ok(ToDto(c));
        });

        g.MapPost("/", async (SaveCatchRequest r, ClaimsPrincipal p, UserManager<AppUser> users, AppDbContext db,
            ForecastService forecasts, TimeProvider clock, CancellationToken ct) =>
        {
            if (Validate.Catch(r) is { } errors) return Results.ValidationProblem(errors);
            var user = await users.GetUserAsync(p);
            if (user is null) return Results.Unauthorized();

            var c = new Catch { UserId = user.Id };
            var problem = await Apply(c, r, user, db, forecasts, clock, ct);
            if (problem is not null) return problem;
            db.Catches.Add(c);
            await db.SaveChangesAsync(ct);
            var saved = await Query(db, user.Id).FirstAsync(x => x.Id == c.Id, ct);
            return Results.Created($"/catches/{c.Id}", ToDto(saved));
        });

        g.MapPut("/{id:guid}", async (Guid id, SaveCatchRequest r, ClaimsPrincipal p, UserManager<AppUser> users,
            AppDbContext db, ForecastService forecasts, TimeProvider clock, CancellationToken ct) =>
        {
            if (Validate.Catch(r) is { } errors) return Results.ValidationProblem(errors);
            var user = await users.GetUserAsync(p);
            if (user is null) return Results.Unauthorized();
            var c = await db.Catches.FirstOrDefaultAsync(x => x.Id == id && x.UserId == user.Id, ct);
            if (c is null) return Results.NotFound();

            var problem = await Apply(c, r, user, db, forecasts, clock, ct);
            if (problem is not null) return problem;
            await db.SaveChangesAsync(ct);
            var saved = await Query(db, user.Id).FirstAsync(x => x.Id == c.Id, ct);
            return Results.Ok(ToDto(saved));
        });

        g.MapDelete("/{id:guid}", async (Guid id, ClaimsPrincipal p, UserManager<AppUser> users, AppDbContext db, PhotoStore photos) =>
        {
            var uid = users.GetUserId(p)!;
            var c = await db.Catches.FirstOrDefaultAsync(x => x.Id == id && x.UserId == uid);
            if (c is null) return Results.NotFound();
            photos.Delete(c.PhotoFile);
            db.Catches.Remove(c);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        g.MapPost("/{id:guid}/photo", async (Guid id, IFormFile photo, ClaimsPrincipal p, UserManager<AppUser> users,
            AppDbContext db, PhotoStore photos) =>
        {
            var uid = users.GetUserId(p)!;
            var c = await db.Catches.FirstOrDefaultAsync(x => x.Id == id && x.UserId == uid);
            if (c is null) return Results.NotFound();
            if (photo.Length is 0 or > MaxPhotoBytes)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["photo"] = ["Photo must be under 8 MB."] });

            await using var stream = photo.OpenReadStream();
            var file = await photos.SaveAsync(stream);
            if (file is null)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["photo"] = ["Send a JPEG or PNG photo."] });

            photos.Delete(c.PhotoFile);
            c.PhotoFile = file;
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).DisableAntiforgery();

        g.MapGet("/{id:guid}/photo", async (Guid id, ClaimsPrincipal p, UserManager<AppUser> users, AppDbContext db, PhotoStore photos) =>
        {
            var uid = users.GetUserId(p)!;
            var file = await db.Catches.Where(x => x.Id == id && x.UserId == uid).Select(x => x.PhotoFile).FirstOrDefaultAsync();
            var path = photos.PathFor(file);
            return path is null ? Results.NotFound() : Results.File(path, file!.EndsWith(".png") ? "image/png" : "image/jpeg");
        });
    }

    static IQueryable<Catch> Query(AppDbContext db, string uid) =>
        db.Catches.AsNoTracking().Include(c => c.Spot).Include(c => c.Species).Where(c => c.UserId == uid);

    static async Task<IResult?> Apply(Catch c, SaveCatchRequest r, AppUser user, AppDbContext db,
        ForecastService forecasts, TimeProvider clock, CancellationToken ct)
    {
        Spot? spot = null;
        if (r.SpotId is { } sid)
        {
            spot = await db.Spots.AsNoTracking().FirstOrDefaultAsync(s => s.Id == sid && (s.UserId == user.Id || !s.IsPrivate), ct);
            if (spot is null)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["spotId"] = ["Spot not found."] });
        }

        if (r.Lat is null && spot is null)
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["position"] = ["Send a position or a spot."] });

        var point = r.Lat is { } lat && r.Lon is { } lon ? SpotEndpoints.ToPoint(lat, lon) : spot!.Location;

        // No spot chosen: attach the nearest of your own spots within 300 m (PostGIS ST_DWithin on geography).
        spot ??= await db.Spots.AsNoTracking()
            .Where(s => s.UserId == user.Id && s.Location.IsWithinDistance(point, AutoAttachMetres))
            .OrderBy(s => s.Location.Distance(point))
            .FirstOrDefaultAsync(ct);

        if (r.SpeciesId is { } spid && !await db.Species.AnyAsync(s => s.Id == spid, ct))
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["speciesId"] = ["Unknown species."] });

        var caughtAt = r.CaughtAt ?? clock.GetUtcNow();
        var timeOrPlaceChanged = c.ConditionsJson is null || c.CaughtAt != caughtAt || !c.Location.EqualsExact(point);

        c.SpotId = spot?.Id;
        c.CaughtAt = caughtAt;
        c.Location = point;
        c.SpeciesId = r.SpeciesId;
        c.LengthCm = r.LengthCm;
        c.WeightKg = r.WeightKg;
        c.BaitOrMethod = string.IsNullOrWhiteSpace(r.BaitOrMethod) ? null : r.BaitOrMethod.Trim();
        c.Released = r.Released;
        c.Notes = string.IsNullOrWhiteSpace(r.Notes) ? null : r.Notes.Trim();

        if (timeOrPlaceChanged)
            c.ConditionsJson = await Snapshot(point.Y, point.X, caughtAt, spot, user, forecasts, ct);
        return null;
    }

    /// <summary>The scored forecast hour at the catch time, saved so it survives after forecasts expire.</summary>
    static async Task<string?> Snapshot(double lat, double lon, DateTimeOffset at, Spot? spot, AppUser user,
        ForecastService forecasts, CancellationToken ct)
    {
        var cell = await forecasts.GetAsync(lat, lon, ct);
        if (cell is null) return null;
        var scoredSpot = spot ?? new Spot { Type = SpotType.Boat };
        var scored = WindowScorer.ScoreAll(cell.Forecast, scoredSpot, Limits.For(user));
        var hour = scored.FirstOrDefault(h => h.Hour.Time <= at && at < h.Hour.Time.AddHours(1));
        return hour is null ? null : JsonSerializer.Serialize(hour, ForecastService.Json);
    }

    static CatchDto ToDto(Catch c) => new(c.Id, c.SpotId, c.Spot?.Name, c.CaughtAt, c.Location.Y, c.Location.X,
        c.SpeciesId, c.Species?.NameEn, c.Species?.NameAr, c.LengthCm, c.WeightKg, c.BaitOrMethod, c.Released,
        c.PhotoFile is not null, c.Notes,
        c.ConditionsJson is null ? null : JsonSerializer.Deserialize<ScoredHour>(c.ConditionsJson, ForecastService.Json));
}

/// <summary>Stores catch photos on local disk. The app already shrinks photos before upload.</summary>
public class PhotoStore(IConfiguration config, IWebHostEnvironment env)
{
    string Dir
    {
        get
        {
            var d = config["Photos:Directory"] ?? Path.Combine(env.ContentRootPath, "App_Data", "photos");
            Directory.CreateDirectory(d);
            return d;
        }
    }

    public async Task<string?> SaveAsync(Stream s)
    {
        var head = new byte[8];
        var read = await s.ReadAtLeastAsync(head, head.Length, throwOnEndOfStream: false);
        string? ext = read >= 3 && head[0] == 0xFF && head[1] == 0xD8 && head[2] == 0xFF ? ".jpg"
            : read >= 8 && head[0] == 0x89 && head[1] == 0x50 && head[2] == 0x4E && head[3] == 0x47 ? ".png"
            : null;
        if (ext is null) return null;

        var name = Guid.NewGuid().ToString("N") + ext;
        await using var f = File.Create(Path.Combine(Dir, name));
        await f.WriteAsync(head.AsMemory(0, read));
        await s.CopyToAsync(f);
        return name;
    }

    public string? PathFor(string? file)
    {
        if (string.IsNullOrEmpty(file) || file.Contains('/') || file.Contains('\\') || file.Contains("..")) return null;
        var path = Path.Combine(Dir, file);
        return File.Exists(path) ? path : null;
    }

    public void Delete(string? file)
    {
        if (PathFor(file) is { } path) File.Delete(path);
    }
}
