import React, {useEffect, useRef, useState} from 'react';
import Layout from '@theme/Layout';
import BrowserOnly from '@docusaurus/BrowserOnly';

// The simulator is plain JavaScript and three.js. It only loads on this page.
function Sim() {
  const host = useRef(null);
  const [state, setState] = useState('loading');
  useEffect(() => {
    let stop, gone = false;
    import('../sim/app.js')
      .then(({mount}) => { if (!gone) { stop = mount(host.current); setState('ready'); } })
      .catch((e) => { console.error(e); if (!gone) setState('failed'); });
    return () => { gone = true; stop?.(); };
  }, []);
  return (
    <>
      {state === 'loading' && <p style={{padding: 24}}>Loading the workbench…</p>}
      {state === 'failed' && <p style={{padding: 24}}>The 3D view could not start. It needs WebGL 2. Update the browser, or turn on hardware acceleration in its settings.</p>}
      <div ref={host} style={{height: '100%'}} />
    </>
  );
}

export default function WiringSim() {
  return (
    <Layout title="FRC wiring simulator" description="Wire an FRC robot in 3D: power, fuses, CAN, swerve, mechanisms and vision. Make mistakes, watch what burns, and replay it." noFooter>
      <main style={{height: 'calc(100dvh - var(--ifm-navbar-height))', minHeight: 420, overflow: 'hidden'}}>
        <BrowserOnly fallback={<p style={{padding: 24}}>Loading the workbench…</p>}>{() => <Sim />}</BrowserOnly>
      </main>
    </Layout>
  );
}
