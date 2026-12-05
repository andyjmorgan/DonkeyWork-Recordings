using System.Threading.Channels;
using Murmur.Audio.Contracts.Messages;
using Murmur.Audio.Contracts.Services;

namespace Murmur.Audio.Core.Services;

public sealed class InMemoryAudioGenerationDispatcher : IAudioGenerationDispatcher
{
    private readonly Channel<GenerateAudioRecordingCommand> _channel;

    public InMemoryAudioGenerationDispatcher(Channel<GenerateAudioRecordingCommand> channel)
    {
        _channel = channel;
    }

    public ValueTask DispatchAsync(GenerateAudioRecordingCommand command, CancellationToken cancellationToken = default)
        => _channel.Writer.WriteAsync(command, cancellationToken);
}
