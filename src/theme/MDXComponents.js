import MDXComponents from '@theme-original/MDXComponents';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import Video from '@site/src/components/Video';
import Embed from '@site/src/components/Embed';
import Gate from '@site/src/components/Gate';
import Quiz from '@site/src/components/Quiz';
import Ask, {Analogy, TeachBack} from '@site/src/components/Ask';
import {Resources, ResourceLibrary, R1} from '@site/src/components/Resources';
import VideoLibrary, {LearnFRCGrid} from '@site/src/components/VideoLibrary';
import PidLab from '@site/src/components/PidLab';
import Walkthrough from '@site/src/components/Walkthrough';
import CalibrationLab from '@site/src/components/CalibrationLab';
import LocalVideo from '@site/src/components/LocalVideo';

export default {...MDXComponents, Tabs, TabItem, Video, Embed, Gate, Quiz, Ask, Analogy, TeachBack, Resources, ResourceLibrary, R1, VideoLibrary, LearnFRCGrid, PidLab, Walkthrough, CalibrationLab, LocalVideo};
