namespace DonkeyWork.Recordings.Audio.Core.Options;

public sealed class RecordingsOptions
{
    public const string SectionName = "Recordings";

    public string PublicBaseUrl { get; set; } = "https://murmur.andrewmorgan.ai";

    public string DefaultCoverImageUrl { get; set; } = "https://s3.donkeywork.dev/images/podcast-covers/murmur.jpg";

    public string DefaultFeedTitle { get; set; } = "Murmur";

    public string DefaultFeedDescription { get; set; } = "Audio recordings generated with Murmur.";

    public string DefaultLanguage { get; set; } = "en-US";
}
