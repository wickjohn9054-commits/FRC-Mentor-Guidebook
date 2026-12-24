// @ts-check
/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  mentoring: [
    'start-here',
    {type: 'category', label: 'Being a mentor', collapsed: false, items: [
      'mentoring/role', 'mentoring/requirements', 'mentoring/how-to-teach', 'mentoring/how-to-mentor',
      'mentoring/running-a-session', 'mentoring/season-playbook', 'mentoring/competition', 'mentoring/ai-and-copilot',
      'mentoring/safety-and-conduct', 'mentoring/onboarding-checklist',
    ]},
  ],
  path: [
    'path/overview',
    {type: 'category', label: 'Blocks', collapsed: false, items: [
      'path/a-orientation', 'path/b-electrical', 'path/c-toolchain', 'path/d-motors-sensors', 'path/e-command-based',
      'path/f-control-swerve', 'path/g-mechanisms', 'path/h-autonomous', 'path/i-vision', 'path/vision-walkthrough', 'path/j-logging-sim',
    ]},
    'path/student-course-map',
  ],
  systemcore: [
    'systemcore/overview', 'systemcore/roborio-vs-systemcore', 'systemcore/first-boot', 'systemcore/radio', 'systemcore/programming-2027', 'systemcore/videos',
  ],
  library: ['library/resources', 'library/videos', 'library/learnfrc', 'library/course-decks'],
};
export default sidebars;
