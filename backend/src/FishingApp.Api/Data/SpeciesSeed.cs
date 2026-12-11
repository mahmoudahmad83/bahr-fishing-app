namespace FishingApp.Api.Data;

/// <summary>
/// Short starter list of fish commonly caught around Hurghada. Local Arabic names vary by port;
/// ask the group and correct them here (then add a migration) if yours differ.
/// </summary>
public static class SpeciesSeed
{
    public static readonly Species[] All =
    [
        new() { Id = 1,  NameEn = "Grouper",              NameAr = "هامور",                  ScientificName = "Epinephelus spp." },
        new() { Id = 2,  NameEn = "Coral grouper",        NameAr = "ناجل",                   ScientificName = "Plectropomus spp." },
        new() { Id = 3,  NameEn = "Emperor",              NameAr = "شعور",                   ScientificName = "Lethrinus spp." },
        new() { Id = 4,  NameEn = "Two-spot red snapper", NameAr = "بهار",                   ScientificName = "Lutjanus bohar" },
        new() { Id = 5,  NameEn = "Spanish mackerel",     NameAr = "دراك",                   ScientificName = "Scomberomorus commerson" },
        new() { Id = 6,  NameEn = "Giant trevally",       NameAr = "تريفالي عملاق",          ScientificName = "Caranx ignobilis" },
        new() { Id = 7,  NameEn = "Bluefin trevally",     NameAr = "تريفالي أزرق الزعانف",   ScientificName = "Caranx melampygus" },
        new() { Id = 8,  NameEn = "Great barracuda",      NameAr = "باراكودا",               ScientificName = "Sphyraena barracuda" },
        new() { Id = 9,  NameEn = "Yellowfin tuna",       NameAr = "تونة صفراء الزعانف",     ScientificName = "Thunnus albacares" },
        new() { Id = 10, NameEn = "Kawakawa (bonito)",    NameAr = "بونيتو",                 ScientificName = "Euthynnus affinis" },
        new() { Id = 11, NameEn = "Mahi-mahi",            NameAr = "دورادو",                 ScientificName = "Coryphaena hippurus" },
        new() { Id = 12, NameEn = "Parrotfish",           NameAr = "حريد",                   ScientificName = "Scaridae" },
        new() { Id = 13, NameEn = "Rabbitfish",           NameAr = "سيجان",                  ScientificName = "Siganus spp." },
        new() { Id = 14, NameEn = "Mullet",               NameAr = "بوري",                   ScientificName = "Mugilidae" },
        new() { Id = 15, NameEn = "Needlefish",           NameAr = "سمكة إبرة",              ScientificName = "Tylosurus crocodilus" },
        new() { Id = 16, NameEn = "Indian mackerel",      NameAr = "ماكريل هندي",            ScientificName = "Rastrelliger kanagurta" },
        new() { Id = 17, NameEn = "Sailfish",             NameAr = "سمكة الشراع",            ScientificName = "Istiophorus platypterus" },
        new() { Id = 99, NameEn = "Other",                NameAr = "أخرى",                   ScientificName = null },
    ];
}
