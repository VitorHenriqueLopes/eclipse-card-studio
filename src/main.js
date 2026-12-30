import './ui/styles.css';
import './ui/editor.js';
import './ui/export-panel.js';
import './ui/audio-lab.js';
import './ui/simulator.js';
import './ui/usm-studio.js';
import { refreshTimeline } from './animation/timeline.js';
import { projectList } from './ui/projects.js';

refreshTimeline();
projectList();
