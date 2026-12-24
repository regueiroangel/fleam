import { Config } from '@remotion/cli/config';

Config.setEntryPoint('src/index.ts');
Config.setChromiumOpenGlRenderer('angle-egl');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
Config.setOverwriteOutput(true);
