using Murmur.Audio.Contracts.Messages;

namespace Murmur.Audio.Contracts.Services;

public interface IAudioGenerationDispatcher
{
    ValueTask DispatchAsync(GenerateAudioRecordingCommand command, CancellationToken cancellationToken = default);
}
