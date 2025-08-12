import React, { useRef, useEffect, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

type Props = { controlMode: 'timing'|'swipe' }

export default function Game({controlMode}:Props){
  return (
    <div style={{position:'relative'}}>
      <div style={{height:640, borderRadius:8, overflow:'hidden'}} className="panel">
        <Canvas camera={{position:[0,8,20], fov:50}}>
          <ambientLight intensity={0.6} />
          <directionalLight position={[5,10,5]} intensity={0.8} />
          <Scene controlMode={controlMode} />
        </Canvas>
      </div>
      <div className="hud panel">
        <Scoreboard />
      </div>
      <Controls controlMode={controlMode} />
    </div>
  )
}

function Pitch(){
  return (
    <group>
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,0,0]}>
        <planeGeometry args={[60,40]} />
        <meshStandardMaterial color={'#0b6b3a'} />
      </mesh>
      <mesh position={[0,0.01,0]}>
        <boxGeometry args={[12,0.02,3]} />
        <meshStandardMaterial color={'#d6b370'} />
      </mesh>
      <mesh position={[0,0.03,0.9]}>
        <boxGeometry args={[2.4,0.01,0.02]} />
        <meshStandardMaterial color={'#ffffff'} />
      </mesh>
      <mesh position={[0,0.03,-0.9]}>
        <boxGeometry args={[2.4,0.01,0.02]} />
        <meshStandardMaterial color={'#ffffff'} />
      </mesh>
    </group>
  )
}

function Scene({controlMode}:{controlMode:'timing'|'swipe'}){
  const ballRef = useRef<any>()
  const [ballState, setBallState] = useState({active:false, pos:[0,1,-18], vel:[0,0,0], t:0, bounced:0, hit:false})
  const [score, setScore] = useState(0)
  const [balls, setBalls] = useState(0)
  const [wickets, setWickets] = useState(0)
  const [overs] = useState(4)
  const [gameOver, setGameOver] = useState(false)
  const batsmanZ = 0.8

  // Bowl launcher: only if game not over and no active ball
  useEffect(()=>{
    const iv = setInterval(()=>{
      setBallState(s=>{
        if(s.active || gameOver || balls >= overs*6) return s
        // spawn ball from bowler at -18 towards batsman (positive z)
        return {active:true, pos:[0,1,-18], vel:[(Math.random()-0.5)*0.6, 2.8, 16 + Math.random()*2], t:0, bounced:0, hit:false}
      })
    }, 2300)
    return ()=> clearInterval(iv)
  },[gameOver, balls, overs])

  // Listen for hit events from Controls
  useEffect(()=>{
    const handler = (e:any)=>{
      const detail = e.detail || {}
      if(!ballState.active) return
      // allow hit only when ball near batsman
      const z = ballRef.current?.position.z ?? -18
      const y = ballRef.current?.position.y ?? 1
      const inZone = z > (batsmanZ - 1.2) && z < (batsmanZ + 1.6) && y > 0.4 && y < 2.8
      if(!inZone) {
        // if attempted outside zone, treat as miss (no effect)
        // optionally play edge sound or nothing
        return
      }
      const { power = 0.8, angle = 0, timingScore = 0.5 } = detail
      const quality = Math.max(0, Math.min(1, timingScore))
      const baseP = power * (0.6 + 0.9*quality)
      // Apply hit: convert angle to world x/z components. angle from swipe (screen coords)
      const vx = Math.sin(angle) * baseP * 10 + (Math.random()-0.5)*1.2
      const vy = 3 + quality*5 + Math.random()*0.8
      const vz = 8 + baseP*10 + (Math.random()*2 -1)
      setBallState(s=> ({...s, vel:[vx, vy, vz], hit:true}))
    }
    window.addEventListener('cricket-hit', handler)
    return ()=> window.removeEventListener('cricket-hit', handler)
  },[ballState])

  // physics update
  useFrame((state,delta)=>{
    if(ballState.active && ballRef.current){
      const pos = ballRef.current.position
      let [vx,vy,vz] = ballState.vel
      // gravity
      vy -= 9.8 * delta
      pos.x += vx * delta
      pos.y += vy * delta
      pos.z += vz * delta
      // detect first ground contact (bounce) to simulate pitch bounce
      if(pos.y < 0.25 && ballState.bounced < 2){
        // first bounce reduces vertical and forward velocity
        vy = Math.abs(vy) * (ballState.hit ? 0.3 : 0.5)
        vz = vz * 0.6
        pos.y = 0.25
        setBallState(s=> ({...s, vel:[vx, vy, vz], bounced: s.bounced+1}))
      } else if(pos.y < 0.25 && ballState.bounced >= 2){
        // ball has come to rest (or in fielder area)
        pos.y = 0.25
        // Evaluate outcome only once when ball stops after hit or pass
        if(ballState.hit){
          // compute runs based on landing position
          const x = pos.x, z = pos.z
          const dist = Math.sqrt(x*x + (z - batsmanZ)*(z - batsmanZ))
          let runs = 0
          if(dist > 22) runs = 6
          else if(dist > 14) runs = 4
          else if(dist > 7) runs = 2
          else if(dist > 2) runs = 1
          else runs = 0
          setScore(s=> s + runs)
          window.dispatchEvent(new CustomEvent('cricket-score',{detail: score + runs}))
        } else {
          // not hit: check for wicket if ball passes close to stumps and low
          if(pos.z > batsmanZ + 0.5 && Math.abs(pos.x) < 0.6){
            setWickets(w=> w+1)
          }
        }
        // count ball and reset after short delay
        setTimeout(()=>{
          setBalls(b=> b+1)
          window.dispatchEvent(new CustomEvent('cricket-balls',{detail: balls + 1}))
          if(balls + 1 >= overs * 6) setGameOver(true)
          // reset ball for next
          ballRef.current.position.set(0,1,-18)
          setBallState({active:false, pos:[0,1,-18], vel:[0,0,0], t:0, bounced:0, hit:false})
        }, 450)
      } else {
        // update state t
        setBallState(s=> ({...s, vel:[vx,vy,vz], pos:[pos.x,pos.y,pos.z], t: s.t + delta}))
      }
    }
  })

  return (
    <group>
      <Pitch />
      {/* Bowler stand when no ball */}
      <mesh position={[0,1,-18]} visible={!ballState.active}>
        <cylinderGeometry args={[0.6,0.6,1.8,12]} />
        <meshStandardMaterial color={'#f59e0b'} />
      </mesh>
      {/* Batsman as a sphere */}
      <mesh position={[0,1,batsmanZ]}>
        <sphereGeometry args={[0.5,16,12]} />
        <meshStandardMaterial color={'#ef4444'} />
      </mesh>
      {/* Ball */}
      <mesh ref={ballRef} position={ballState.pos}>
        <sphereGeometry args={[0.16,12,8]} />
        <meshStandardMaterial color={'#111827'} />
      </mesh>
    </group>
  )
}

function Controls({controlMode}:{controlMode:'timing'|'swipe'}){
  const [pulse, setPulse] = useState(0)
  const [swipeStart, setSwipeStart] = useState<{x:number,y:number}|null>(null)

  useEffect(()=>{
    let raf:number
    const loop = ()=>{ setPulse(p=> (p+1)%100); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return ()=> cancelAnimationFrame(raf)
  },[])

  // Timing hit handler
  useEffect(()=>{
    const onHit = ()=>{
      const score = (50 - Math.abs(50 - (pulse%100))) / 50 // 0..1 where 1 best
      const detail = { power: 0.9, angle: 0, timingScore: score }
      window.dispatchEvent(new CustomEvent('cricket-hit',{ detail }))
    }
    window.addEventListener('timing-hit', onHit)
    const onSpace = (e:KeyboardEvent)=>{ if(e.code==='Space') window.dispatchEvent(new Event('timing-hit')) }
    window.addEventListener('keydown', onSpace)
    return ()=>{ window.removeEventListener('timing-hit', onHit); window.removeEventListener('keydown', onSpace) }
  },[pulse])

  // Swipe handlers (screen coords)
  useEffect(()=>{
    const onDown = (e:any)=>{
      setSwipeStart({x:e.clientX, y:e.clientY})
    }
    const onUp = (e:any)=>{
      if(!swipeStart) return
      const dx = e.clientX - swipeStart.x
      const dy = e.clientY - swipeStart.y
      const dist = Math.hypot(dx,dy)
      const power = Math.min(1, dist / 300)
      const angle = Math.atan2(dy, dx) // screen angle
      const detail = { power, angle, timingScore: 0.75 }
      window.dispatchEvent(new CustomEvent('cricket-hit',{ detail }))
      setSwipeStart(null)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    return ()=>{ window.removeEventListener('pointerdown', onDown); window.removeEventListener('pointerup', onUp) }
  },[swipeStart])

  return (
    <div style={{position:'absolute', left:16, bottom:16}}>
      {controlMode === 'timing' && (
        <div style={{width:420}}>
          <div style={{marginBottom:6, color:'#ddd'}}>Timing Bar — press <b>Space</b> or click the bar</div>
          <div className="timing-bar" onClick={()=> window.dispatchEvent(new Event('timing-hit'))}>
            <div className="pulse" style={{left:`${pulse}%`}} />
            <div style={{position:'absolute', left:'46%', top:0, bottom:0, width:'8%', background:'rgba(34,197,94,0.15)'}} />
          </div>
        </div>
      )}
      {controlMode === 'swipe' && (
        <div style={{color:'#ddd'}}>Swipe on canvas: click-drag then release to hit.</div>
      )}
    </div>
  )
}

function Scoreboard(){
  const [score, setScore] = useState(0)
  const [balls, setBalls] = useState(0)
  const [wickets, setWickets] = useState(0)

  useEffect(()=>{
    const onScore = (e:any)=> setScore(e.detail)
    const onBalls = (e:any)=> setBalls(e.detail)
    const onW = (e:any)=> setWickets(e.detail)
    window.addEventListener('cricket-score', onScore)
    window.addEventListener('cricket-balls', onBalls)
    window.addEventListener('cricket-wicket', onW)
    return ()=>{ window.removeEventListener('cricket-score', onScore); window.removeEventListener('cricket-balls', onBalls); window.removeEventListener('cricket-wicket', onW) }
  },[])

  return (
    <div>
      <h3>Scoreboard</h3>
      <div><b>RCB</b> {score} / {wickets}</div>
      <div>Balls: {balls}</div>
    </div>
  )
}
