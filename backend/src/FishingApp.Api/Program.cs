using System.Text.Json;
using System.Text.Json.Serialization;
using FishingApp.Api.Data;
using FishingApp.Api.Endpoints;
using FishingApp.Api.Forecast;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseNpgsql(config.GetConnectionString("Default"), npg => npg.UseNetTopologySuite()));

builder.Services.AddAuthorization();
builder.Services.AddIdentityApiEndpoints<AppUser>(o =>
    {
        o.User.RequireUniqueEmail = true;
        o.Password.RequiredLength = 8;
        o.Password.RequireNonAlphanumeric = false;
        o.Password.RequireUppercase = false;
        o.Password.RequireDigit = false;
    })
    .AddEntityFrameworkStores<AppDbContext>();

// Stay signed in for 90 days between app opens; access tokens last 1 hour and refresh silently.
builder.Services.Configure<BearerTokenOptions>(IdentityConstants.BearerScheme,
    o => o.RefreshTokenExpiration = TimeSpan.FromDays(90));

// Keep token-signing keys on disk so restarts don't sign everyone out.
builder.Services.AddDataProtection()
    .PersistKeysToFileSystem(new DirectoryInfo(config["DataProtection:KeysDirectory"]
        ?? Path.Combine(builder.Environment.ContentRootPath, "App_Data", "keys")));

builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
});
ForecastService.Json.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddHttpClient<IForecastProvider, OpenMeteoClient>(c =>
{
    c.Timeout = TimeSpan.FromSeconds(20);
    c.DefaultRequestHeaders.UserAgent.ParseAdd("hurghada-fishing/0.1");
});
builder.Services.AddScoped<ForecastService>();
builder.Services.AddHostedService<ForecastRefreshService>();
builder.Services.AddSingleton<PhotoStore>();
builder.Services.AddProblemDetails();

var app = builder.Build();

if (config.GetValue("Database:MigrateOnStartup", true))
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

app.UseExceptionHandler();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/", () => Results.Ok(new
{
    name = "Hurghada Fishing API",
    version = "0.1.0",
    attribution = SpotEndpoints.Attribution,
}));
app.MapGet("/health", () => Results.Ok("ok"));

// Sign-up needs the group's invite code so only your friends can register.
app.MapGroup("/auth")
    .MapIdentityApi<AppUser>()
    .AddEndpointFilter(async (ctx, next) =>
    {
        var http = ctx.HttpContext;
        if (http.Request.Path.Value?.EndsWith("/register", StringComparison.OrdinalIgnoreCase) == true)
        {
            var expected = config["Registration:InviteCode"];
            if (string.IsNullOrEmpty(expected))
                return Results.Problem("Registration is closed: set Registration:InviteCode on the server.", statusCode: 403);
            if (!string.Equals(http.Request.Headers["X-Invite-Code"].ToString(), expected, StringComparison.Ordinal))
                return Results.Problem("Wrong invite code.", statusCode: 403);
        }
        return await next(ctx);
    });

app.MapMe();
app.MapSpots();
app.MapCatches();

app.Run();

public partial class Program;
