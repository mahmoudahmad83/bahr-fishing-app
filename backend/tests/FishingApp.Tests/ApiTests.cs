using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FishingApp.Api.Data;
using FishingApp.Api.Forecast;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace FishingApp.Tests;

/// <summary>A fake provider so tests never call the real Open-Meteo API.</summary>
public class FakeProvider : IForecastProvider
{
    public int Calls;
    public Task<CellForecast> FetchAsync(double lat, double lon, CancellationToken ct)
    {
        Interlocked.Increment(ref Calls);
        var start = DateTimeOffset.UtcNow.Date.AddDays(-1);
        var hours = Enumerable.Range(0, 24 * 11).Select(i => new HourlyPoint(
            new DateTimeOffset(start.AddHours(i), TimeSpan.Zero), 24, 1013, 10 + i % 5, 320, 18, 0, 10,
            0.4, 330, 4, 0.2, 330, 7, 24.5, 0.1, 0.4, 160)).ToList();
        var days = Enumerable.Range(0, 11).Select(d =>
        {
            var day = new DateTimeOffset(start.AddDays(d), TimeSpan.Zero);
            return new SunDay(DateOnly.FromDateTime(day.UtcDateTime), day.AddHours(4.4), day.AddHours(14.8));
        }).ToList();
        return Task.FromResult(new CellForecast(lat, lon, hours, days));
    }
}

public class ApiFactory : WebApplicationFactory<Program>
{
    public readonly FakeProvider Provider = new();
    public readonly string PhotoDir = Path.Combine(Path.GetTempPath(), "fishing-test-photos-" + Guid.NewGuid().ToString("N"));

    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        var cs = Environment.GetEnvironmentVariable("TEST_DB")
                 ?? "Host=localhost;Database=fishing_test;Username=fishing;Password=fishing";
        b.UseSetting("ConnectionStrings:Default", cs);
        b.UseSetting("Registration:InviteCode", "friends");
        b.UseSetting("Forecast:BackgroundRefresh", "false");
        b.UseSetting("Photos:Directory", PhotoDir);
        b.UseSetting("DataProtection:KeysDirectory", Path.Combine(PhotoDir, "keys"));
        b.ConfigureServices(s =>
        {
            s.RemoveAll<IForecastProvider>();
            s.AddSingleton<IForecastProvider>(Provider);
        });
    }

    public async Task ResetAsync()
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.ExecuteSqlRawAsync("""TRUNCATE "Catches", "Spots", "ForecastCells", "AspNetUsers" CASCADE""");
    }
}

public class ApiTests(ApiFactory f) : IClassFixture<ApiFactory>, IAsyncLifetime
{
    public Task InitializeAsync() => f.ResetAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    async Task<HttpClient> SignedIn(string email)
    {
        var c = f.CreateClient();
        var reg = new HttpRequestMessage(HttpMethod.Post, "/auth/register")
        {
            Content = JsonContent.Create(new { email, password = "fish-the-reef" }),
        };
        reg.Headers.Add("X-Invite-Code", "friends");
        (await c.SendAsync(reg)).EnsureSuccessStatusCode();
        var login = await c.PostAsJsonAsync("/auth/login", new { email, password = "fish-the-reef" });
        login.EnsureSuccessStatusCode();
        var token = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return c;
    }

    static object Spot(string name, bool isPrivate = true) => new
    {
        name, lat = 27.2310, lon = 33.8420, type = "shore", shoreFacingDeg = 90, isPrivate, notes = "test",
    };

    [Fact]
    public async Task Register_needs_the_invite_code()
    {
        var c = f.CreateClient();
        var r = await c.PostAsJsonAsync("/auth/register", new { email = "x@example.com", password = "fish-the-reef" });
        Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode);
    }

    [Fact]
    public async Task Endpoints_need_sign_in()
    {
        var r = await f.CreateClient().GetAsync("/spots");
        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
    }

    [Fact]
    public async Task Profile_limits_can_be_changed_and_are_validated()
    {
        var c = await SignedIn("a@example.com");
        var ok = await c.PutAsJsonAsync("/me", new { displayName = "Ali", units = "knots", maxWindKmh = 30, maxWaveM = 1.2 });
        ok.EnsureSuccessStatusCode();
        var me = await c.GetFromJsonAsync<JsonElement>("/me");
        Assert.Equal("knots", me.GetProperty("units").GetString());
        Assert.Equal(30, me.GetProperty("maxWindKmh").GetDouble());

        var bad = await c.PutAsJsonAsync("/me", new { maxWindKmh = 500 });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
    }

    [Fact]
    public async Task Spot_conditions_have_scores_reasons_windows_and_are_cached_per_cell()
    {
        var c = await SignedIn("b@example.com");
        var spot = await (await c.PostAsJsonAsync("/spots", Spot("Old marina"))).Content.ReadFromJsonAsync<JsonElement>();
        var id = spot.GetProperty("id").GetString();
        await c.PostAsJsonAsync("/spots", Spot("Next door")); // same 0.1° cell

        var before = f.Provider.Calls;
        var cond = await c.GetFromJsonAsync<JsonElement>($"/spots/{id}/conditions");
        var spots = await c.GetFromJsonAsync<JsonElement[]>("/spots");
        await c.GetFromJsonAsync<JsonElement>($"/spots/{spots!.Single(s => s.GetProperty("name").GetString() == "Next door").GetProperty("id")}/conditions");
        Assert.Equal(before + 1, f.Provider.Calls);

        Assert.Equal("27.2_33.8", cond.GetProperty("cellId").GetString());
        Assert.Contains("Open-Meteo", cond.GetProperty("attribution").GetString());
        var now = cond.GetProperty("now");
        Assert.InRange(now.GetProperty("score").GetInt32(), 1, 5);
        Assert.Equal("cross", now.GetProperty("windRelation").GetString()); // NW wind on an east-facing beach
        Assert.True(now.GetProperty("reasons").GetArrayLength() > 0);
        Assert.True(cond.GetProperty("hours").GetArrayLength() >= 24 * 6);
        var outlook = cond.GetProperty("days").EnumerateArray().ToList();
        Assert.InRange(outlook.Count, 9, 10); // today + 9 more; the last day may be cut by the UTC/Cairo shift
        Assert.All(outlook.Take(3), d => Assert.Equal("firm", d.GetProperty("confidence").GetString()));
        Assert.All(outlook.Skip(3), d => Assert.Equal("early", d.GetProperty("confidence").GetString()));
        Assert.Equal(1, outlook[0].GetProperty("dayNumber").GetInt32());
    }

    [Fact]
    public async Task Shore_spot_without_facing_is_rejected()
    {
        var c = await SignedIn("c@example.com");
        var r = await c.PostAsJsonAsync("/spots", new { name = "Beach", lat = 27.2, lon = 33.8, type = "shore", isPrivate = true });
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [Fact]
    public async Task Private_spots_stay_private_and_shared_spots_are_visible_to_friends()
    {
        var a = await SignedIn("d@example.com");
        var b = await SignedIn("e@example.com");
        var secret = await (await a.PostAsJsonAsync("/spots", Spot("Secret reef"))).Content.ReadFromJsonAsync<JsonElement>();
        await a.PostAsJsonAsync("/spots", Spot("Public pier", isPrivate: false));

        var seen = await b.GetFromJsonAsync<JsonElement[]>("/spots");
        var only = Assert.Single(seen!);
        Assert.Equal("Public pier", only.GetProperty("name").GetString());
        Assert.False(only.GetProperty("isMine").GetBoolean());

        Assert.Equal(HttpStatusCode.NotFound, (await b.GetAsync($"/spots/{secret.GetProperty("id")}/conditions")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await b.DeleteAsync($"/spots/{secret.GetProperty("id")}")).StatusCode);
    }

    [Fact]
    public async Task Catch_saves_conditions_attaches_nearby_spot_and_takes_a_photo()
    {
        var c = await SignedIn("f@example.com");
        var spot = await (await c.PostAsJsonAsync("/spots", Spot("Old marina"))).Content.ReadFromJsonAsync<JsonElement>();

        // 100 m from the spot, no spot chosen: should attach automatically.
        var created = await c.PostAsJsonAsync("/catches", new
        {
            lat = 27.2319, lon = 33.8420, speciesId = 5, lengthCm = 64, weightKg = 2.1, baitOrMethod = "Popper", released = true,
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var fish = await created.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(spot.GetProperty("id").GetString(), fish.GetProperty("spotId").GetString());
        Assert.Equal("Spanish mackerel", fish.GetProperty("speciesEn").GetString());
        Assert.Equal("دراك", fish.GetProperty("speciesAr").GetString());
        var cond = fish.GetProperty("conditions");
        Assert.Equal(JsonValueKind.Object, cond.ValueKind);
        Assert.True(cond.GetProperty("hour").GetProperty("windKmh").GetDouble() > 0);

        var id = fish.GetProperty("id").GetString();
        var jpeg = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4, 5 };
        var form = new MultipartFormDataContent { { new ByteArrayContent(jpeg), "photo", "fish.jpg" } };
        Assert.Equal(HttpStatusCode.NoContent, (await c.PostAsync($"/catches/{id}/photo", form)).StatusCode);
        Assert.Equal(jpeg, await c.GetByteArrayAsync($"/catches/{id}/photo"));

        var notImage = new MultipartFormDataContent { { new ByteArrayContent("hello"u8.ToArray()), "photo", "x.jpg" } };
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsync($"/catches/{id}/photo", notImage)).StatusCode);

        var other = await SignedIn("g@example.com");
        Assert.Empty((await other.GetFromJsonAsync<JsonElement[]>("/catches"))!);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/catches/{id}/photo")).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await c.DeleteAsync($"/catches/{id}")).StatusCode);
        Assert.Empty((await c.GetFromJsonAsync<JsonElement[]>("/catches"))!);
    }

    [Fact]
    public async Task Catch_needs_a_position_or_spot()
    {
        var c = await SignedIn("h@example.com");
        var r = await c.PostAsJsonAsync("/catches", new { speciesId = 1, released = false });
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [Fact]
    public async Task Background_refresh_fetches_each_spot_cell_once()
    {
        var c = await SignedIn("i@example.com");
        await c.PostAsJsonAsync("/spots", Spot("Marina"));
        await c.PostAsJsonAsync("/spots", Spot("Marina 2"));
        await c.PostAsJsonAsync("/spots", new { name = "Giftun", lat = 27.19, lon = 33.95, type = "boat", isPrivate = true });

        using var scope = f.Services.CreateScope();
        var before = f.Provider.Calls;
        var n = await ForecastRefreshService.RefreshAllAsync(
            scope.ServiceProvider.GetRequiredService<AppDbContext>(),
            scope.ServiceProvider.GetRequiredService<ForecastService>(),
            TimeSpan.Zero, CancellationToken.None);
        Assert.Equal(2, n);
        Assert.Equal(before + 2, f.Provider.Calls);
    }
}
