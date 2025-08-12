import React, { useState } from 'react'
import Game from './Game'

export default function App(){
  const [mode, setMode] = useState<'timing'|'swipe'>('timing')
  return (
    <div className="app">
      <h1>Cricket 3D — Playable (RCB vs CSK)</h1>
      <div style={{display:'flex',gap:12}}>
        <div style={{flex:1}}>
          <div className="panel">
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <div>
                <div className="score">RCB vs CSK</div>
                <div>Overs: 4 (demo)</div>
              </div>
              <div className="toggle">
                <label style={{marginRight:8}}>Controls:</label>
                <select value={mode} onChange={e=>setMode(e.target.value as any)}>
                  <option value="timing">Timing Bar</option>
                  <option value="swipe">Mouse Swipe</option>
                </select>
              </div>
            </div>
            <div className="controls">
              <button className="btn" onClick={() => window.location.reload()}>Reset</button>
            </div>
          </div>
          <div style={{height:12}} />
          <Game controlMode={mode} />
        </div>
        <div style={{width:320}}>
          <div className="panel">
            <h3>How to play</h3>
            <ol>
              <li>Timing mode: press <b>Space</b> or click the bar when the pulse is inside the green zone for best contact.</li>
              <li>Swipe mode: click & drag on the canvas then release to set direction & power.</li>
              <li>Each over is 6 balls; demo is 4 overs (24 balls).</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  )
}
