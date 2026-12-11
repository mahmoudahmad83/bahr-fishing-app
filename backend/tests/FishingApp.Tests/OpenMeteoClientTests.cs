using System.Net;
using FishingApp.Api.Forecast;
using Microsoft.Extensions.Configuration;

namespace FishingApp.Tests;

public class OpenMeteoClientTests
{
    class Handler : HttpMessageHandler
    {
        public readonly List<string> Urls = [];
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage req, CancellationToken ct)
        {
            var url = req.RequestUri!.ToString();
            Urls.Add(url);
            if (url.Contains("/marine") && url.Contains("forecast_days=10"))
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.BadRequest));
            var body = url.Contains("/marine")
                ? """{"hourly":{"time":[1765411200],"wave_height":[0.5]}}"""
                : """{"hourly":{"time":[1765411200],"wind_speed_10m":[12]},"daily":{"time":[1765411200],"sunrise":[1765426020],"sunset":[1765463400]}}""";
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body) });
        }
    }

    [Fact]
    public async Task Asks_for_10_days_and_falls_back_to_8_for_marine()
    {
        var h = new Handler();
        var config = new ConfigurationBuilder().Build();
        var client = new OpenMeteoClient(new HttpClient(h), config);
        var f = await client.FetchAsync(27.2, 33.8, CancellationToken.None);

        Assert.Contains(h.Urls, u => u.Contains("/forecast?") && u.Contains("forecast_days=10"));
        Assert.Contains(h.Urls, u => u.Contains("/marine?") && u.Contains("forecast_days=8"));
        Assert.Equal(0.5, f.Hours[0].WaveM);
    }
}
