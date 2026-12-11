using System.Security.Claims;
using FishingApp.Api.Data;
using Microsoft.AspNetCore.Identity;

namespace FishingApp.Api.Endpoints;

public static class MeEndpoints
{
    public static void MapMe(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/me").RequireAuthorization();

        g.MapGet("/", async (ClaimsPrincipal p, UserManager<AppUser> users) =>
        {
            var u = await users.GetUserAsync(p);
            return u is null ? Results.Unauthorized() : Results.Ok(ToDto(u));
        });

        g.MapPut("/", async (UpdateMeRequest r, ClaimsPrincipal p, UserManager<AppUser> users) =>
        {
            var u = await users.GetUserAsync(p);
            if (u is null) return Results.Unauthorized();

            var e = new Dictionary<string, string[]>();
            if (r.Language is not null and not ("ar" or "en")) e["language"] = ["Use ar or en."];
            if (r.Units is not null and not ("kmh" or "knots")) e["units"] = ["Use kmh or knots."];
            if (r.MaxWindKmh is < 5 or > 80) e["maxWindKmh"] = ["Max wind must be 5 to 80 km/h."];
            if (r.MaxWaveM is < 0.2 or > 5) e["maxWaveM"] = ["Max wave must be 0.2 to 5 m."];
            if (r.DisplayName?.Length > 80) e["displayName"] = ["Name is too long."];
            if (e.Count > 0) return Results.ValidationProblem(e);

            if (r.DisplayName is not null) u.DisplayName = r.DisplayName.Trim();
            if (r.Language is not null) u.Language = r.Language;
            if (r.Units is not null) u.Units = r.Units;
            if (r.MaxWindKmh is not null) u.MaxWindKmh = r.MaxWindKmh.Value;
            if (r.MaxWaveM is not null) u.MaxWaveM = r.MaxWaveM.Value;
            await users.UpdateAsync(u);
            return Results.Ok(ToDto(u));
        });
    }

    static MeDto ToDto(AppUser u) => new(u.Email ?? "", u.DisplayName, u.Language, u.Units, u.MaxWindKmh, u.MaxWaveM);
}
