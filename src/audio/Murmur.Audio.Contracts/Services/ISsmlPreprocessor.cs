namespace Murmur.Audio.Contracts.Services;

public interface ISsmlPreprocessor
{
    string Wrap(string chunkWithInlineTokens);
}
