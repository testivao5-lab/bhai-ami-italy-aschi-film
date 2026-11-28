import React from 'react';
import { Composition } from 'remotion';
import { Main } from './Video';
import timeline from './data/timeline.json';

export const RemotionRoot: React.FC = () => (
  <Composition id="Main" component={Main} durationInFrames={timeline.total} fps={timeline.fps} width={1920} height={1080} />
);
