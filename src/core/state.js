// Estado de sessão compartilhado entre os módulos de interface (eram globais em window na v2.0).
export const studio = {
  cues: {},
  media: {},
  audio: {},
  volumes: {},
  refreshTimeline: null,
  clearProjectAssets: null,
};
