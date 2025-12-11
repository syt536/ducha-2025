/**
 * AudioPlayer - 自定义音频播放器组件
 *
 * AC4: 支持播放、暂停、进度条拖动、音量调节
 * 样式与 Ant Design 风格一致
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Slider, Button, Space, Typography } from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  SoundOutlined,
  MutedOutlined,
} from '@ant-design/icons';

const { Text } = Typography;

interface AudioPlayerProps {
  src: string;
  fileName?: string;
}

const formatTime = (seconds: number): string => {
  if (!seconds || !isFinite(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ src, fileName }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(80);
  const [isMuted, setIsMuted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const updateTime = useCallback(() => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  }, []);

  const handleLoadedMetadata = useCallback(() => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
      setIsLoading(false);
    }
  }, []);

  const handleEnded = useCallback(() => {
    setIsPlaying(false);
    setCurrentTime(0);
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [updateTime, handleLoadedMetadata, handleEnded]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume / 100;
    }
  }, [volume, isMuted]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleProgressChange = (value: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = value;
      setCurrentTime(value);
    }
  };

  const handleVolumeChange = (value: number) => {
    setVolume(value);
    setIsMuted(false);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  return (
    <div
      style={{
        padding: '12px 16px',
        background: '#fafafa',
        borderRadius: 8,
        border: '1px solid #e8e8e8',
      }}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      {fileName && (
        <Text
          ellipsis
          style={{ display: 'block', marginBottom: 8, fontSize: 13 }}
        >
          {fileName}
        </Text>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {/* 播放/暂停按钮 */}
        <Button
          type="text"
          size="large"
          icon={
            isPlaying ? (
              <PauseCircleOutlined style={{ fontSize: 28 }} />
            ) : (
              <PlayCircleOutlined style={{ fontSize: 28 }} />
            )
          }
          onClick={togglePlay}
          disabled={isLoading}
          style={{ padding: 0, width: 36, height: 36 }}
        />

        {/* 时间显示 */}
        <Text type="secondary" style={{ fontSize: 12, minWidth: 40 }}>
          {formatTime(currentTime)}
        </Text>

        {/* 进度条 */}
        <Slider
          style={{ flex: 1, margin: '0 8px' }}
          min={0}
          max={duration || 100}
          value={currentTime}
          onChange={handleProgressChange}
          tooltip={{ formatter: (v) => formatTime(v || 0) }}
          disabled={isLoading}
        />

        {/* 总时长 */}
        <Text type="secondary" style={{ fontSize: 12, minWidth: 40 }}>
          {formatTime(duration)}
        </Text>

        {/* 音量控制 */}
        <Space size={4}>
          <Button
            type="text"
            size="small"
            icon={
              isMuted || volume === 0 ? <MutedOutlined /> : <SoundOutlined />
            }
            onClick={toggleMute}
          />
          <Slider
            style={{ width: 60 }}
            min={0}
            max={100}
            value={isMuted ? 0 : volume}
            onChange={handleVolumeChange}
            tooltip={{ formatter: (v) => `${v}%` }}
          />
        </Space>
      </div>
    </div>
  );
};
