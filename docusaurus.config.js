// @ts-check
import {themes as prismThemes} from 'prism-react-renderer';

// ── Set these two before the first GitHub Pages deploy (or pass them as env vars) ──
const ORG = process.env.GH_ORG || 'wickjohn9054-commits';
const REPO = process.env.GH_REPO || 'frc-mentor-guidebook';

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'Zero to Mentor',
  tagline: 'The FRC mentor training guidebook: how to teach, how to mentor, and everything technical you need first.',
  favicon: 'img/favicon.svg',
  url: `https://${ORG}.github.io`,
  baseUrl: process.env.BASE_URL || `/${REPO}/`,
  organizationName: ORG,
  projectName: REPO,
  trailingSlash: false,
  onBrokenLinks: 'throw',
  markdown: {hooks: {onBrokenMarkdownLinks: 'throw'}},
  i18n: {defaultLocale: 'en', locales: ['en']},
  headTags: [
    {tagName: 'link', attributes: {rel: 'preconnect', href: 'https://fonts.googleapis.com'}},
    {tagName: 'link', attributes: {rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..100,500..800&family=Plus+Jakarta+Sans:ital,wght@0,400..700;1,400..600&family=JetBrains+Mono:wght@400;600&display=swap'}},
  ],
  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          routeBasePath: 'guide',
          sidebarPath: './sidebars.js',
          editUrl: `https://github.com/${ORG}/${REPO}/edit/main/`,
        },
        blog: false,
        theme: {customCss: './src/css/custom.css'},
      }),
    ],
  ],
  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      colorMode: {respectPrefersColorScheme: true},
      docs: {sidebar: {hideable: true}},
      navbar: {
        title: 'Zero to Mentor',
        logo: {alt: '', src: 'img/favicon.svg'},
        items: [
          {type: 'docSidebar', sidebarId: 'mentoring', position: 'left', label: 'Mentoring'},
          {type: 'docSidebar', sidebarId: 'path', position: 'left', label: 'Training path'},
          {type: 'docSidebar', sidebarId: 'systemcore', position: 'left', label: 'SystemCore 2027'},
          {type: 'docSidebar', sidebarId: 'library', position: 'left', label: 'Resources & videos'},
          {to: '/wiring-sim', label: 'Wiring simulator', position: 'left'},
          {to: '/ascope-sim', label: 'AdvantageScope', position: 'left'},
          {href: `https://github.com/${ORG}/${REPO}`, label: 'GitHub', position: 'right'},
        ],
      },
      footer: {
        style: 'dark',
        links: [
          {title: 'Guide', items: [
            {label: 'Start here', to: '/guide/start-here'},
            {label: 'What a mentor does', to: '/guide/mentoring/role'},
            {label: 'Training path', to: '/guide/path/overview'},
          ]},
          {title: 'Library', items: [
            {label: 'All resources', to: '/guide/library/resources'},
            {label: 'Video library', to: '/guide/library/videos'},
            {label: 'LearnFRC explainers', to: '/guide/library/learnfrc'},
          ]},
          {title: 'Official docs', items: [
            {label: 'WPILib', href: 'https://docs.wpilib.org/en/latest/'},
            {label: 'CTRE Phoenix 6', href: 'https://v6.docs.ctr-electronics.com/en/stable/'},
            {label: 'PhotonVision', href: 'https://docs.photonvision.org/en/latest/'},
          ]},
        ],
        copyright: `The Innovation Story · FRC Team 9609 Paraducks. Built with Docusaurus. Corrections welcome: open a pull request.`,
      },
      prism: {theme: prismThemes.github, darkTheme: prismThemes.dracula, additionalLanguages: ['java', 'bash', 'json']},
      tableOfContents: {minHeadingLevel: 2, maxHeadingLevel: 3},
    }),
};

export default config;
