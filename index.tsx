/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
// Fix: Replaced UMD global `React` with module imports for React hooks and `ReactDOM`.
import React, { useState, useMemo, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';

type SimulationState = 'initial' | 'running' | 'correct' | 'incorrect-exploded' | 'incorrect-safe';

// --- Helper Functions --- //
function getResistorBands(resistance: number): { band1: string; band2: string; band3: string; band4: string; } {
    const colors = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
    
    if (resistance < 10) return { band1: 'black', band2: 'black', band3: 'black', band4: 'gold' };

    const s = resistance.toString();
    const band1 = colors[parseInt(s[0])];
    const band2 = colors[parseInt(s[1])];
    const multiplier = s.length - 2;
    const band3 = colors[multiplier];

    return { band1, band2, band3, band4: 'gold' };
}


// --- Realistic Circuit Components --- //

const Battery = ({ voltage }) => (
  <div className="component battery">
      <div className="battery-body">
          <div className="battery-terminal-positive">+</div>
          <div className="battery-voltage">{voltage}V</div>
          <div className="battery-terminal-negative">-</div>
      </div>
  </div>
);

const Resistor = ({ resistance }) => {
    const bands = getResistorBands(resistance);
    return (
        <div className="component resistor">
            <div className="resistor-wire-left"></div>
            <div className="resistor-body">
                <div className={`band ${bands.band1}`}></div>
                <div className={`band ${bands.band2}`}></div>
                <div className={`band ${bands.band3}`}></div>
                <div className={`band ${bands.band4}`}></div>
            </div>
            <div className="resistor-wire-right"></div>
        </div>
    );
};

const Switch = ({ isClosed, onClick }) => (
  <div className="component switch-container" onClick={onClick} role="switch" aria-checked={isClosed} tabIndex={0} aria-label="Circuit Switch">
    <div className="switch-base"></div>
    <div className={`switch-lever ${isClosed ? 'closed' : ''}`}></div>
    <div className="switch-base"></div>
  </div>
);

const Capacitor = ({ state, isFlipped }) => {
    let capacitorClasses = "component capacitor";
    if (state === 'incorrect-exploded') capacitorClasses += " incorrect blown";
    if (state === 'incorrect-safe') capacitorClasses += " ready incorrect-safe";
    if (state === 'initial' || state === 'running') capacitorClasses += " ready";
    if (state === 'correct') capacitorClasses += " ready charging";

    const style = isFlipped ? { transform: 'translate(-50%, 0) rotate(180deg)' } : {};

    return (
        <div className={capacitorClasses} style={style}>
            <div className="capacitor-body">
                <div className="capacitor-stripe"></div>
            </div>
            {/* Pins are now separate for better connection visuals */}
            <div className="capacitor-pin pin-long"></div>
            <div className="capacitor-pin pin-short"></div>
            
            {state === 'incorrect-exploded' && (
                <div className="blast-container">
                    <div className="fire-effect"></div>
                    <div className="spark s1"></div>
                    <div className="spark s2"></div>
                    <div className="spark s3"></div>
                    <div className="spark s4"></div>
                    <div className="spark s5"></div>
                    <div className="smoke s1"></div>
                    <div className="smoke s2"></div>
                    <div className="smoke s3"></div>
                </div>
            )}
        </div>
    );
};

const CurrentFlow = ({ isVisible }) => {
    const wires = Array.from({ length: 10 }, (_, i) => `w${i + 1}`);
    return (
        <>
            {wires.map(id => (
                <div key={id} className={`current-flow ${id} ${isVisible ? 'animate' : ''}`}></div>
            ))}
        </>
    );
};


// --- Main App Component --- //

function App() {
  const [simulationState, setSimulationState] = useState<SimulationState>('initial');
  const [isPolarityCorrect, setIsPolarityCorrect] = useState(true);
  const [isSwitchClosed, setIsSwitchClosed] = useState(false);
  const [resistance, setResistance] = useState(100); // Default 100 Ohms
  const [voltage, setVoltage] = useState(9); // Default 9 Volts
  const audioRef = useRef<HTMLAudioElement>(null);

  const blastThresholdVoltage = useMemo(() => {
    // A base reverse voltage tolerance + protection from the resistor
    const baseTolerance = 1.5; // Volts
    const protectiveFactor = resistance / 100; // More resistance = more protection
    return baseTolerance + protectiveFactor;
  }, [resistance]);

  const triggerExplosion = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
    }
    setSimulationState('incorrect-exploded');
  };

  useEffect(() => {
    // This effect allows the user to increase voltage to trigger an explosion live
    if (simulationState === 'incorrect-safe' && !isPolarityCorrect && voltage > blastThresholdVoltage) {
      triggerExplosion();
    }
  }, [voltage, simulationState, isPolarityCorrect, blastThresholdVoltage]);


  const handleSwitchToggle = () => {
    if (simulationState !== 'initial') return;

    setIsSwitchClosed(true);
    setSimulationState('running');
    
    // Decide the outcome but wait for animations to play
    setTimeout(() => {
        if (isPolarityCorrect) {
            setSimulationState('correct');
        } else {
            // If incorrect, first check if the voltage is already over the limit
            if (voltage > blastThresholdVoltage) {
                triggerExplosion();
            } else {
                // Otherwise, enter the 'unsafe' state, allowing user to increase voltage
                setSimulationState('incorrect-safe');
            }
        }
    }, 2000); // Current flow animation duration
  };
  
  const handlePolarityFlip = () => {
      if(simulationState === 'initial') {
        setIsPolarityCorrect(prev => !prev);
      }
  };

  const handleReset = () => {
    setSimulationState('initial');
    setIsSwitchClosed(false);
    setIsPolarityCorrect(true);
    setResistance(100);
    setVoltage(9);
  };

  const getStatusMessage = () => {
    switch (simulationState) {
        case 'correct':
            return <p className="status-message success">Success! The capacitor is charging.</p>;
        case 'incorrect-exploded':
            return <p className="status-message danger">BOOM! Voltage exceeded reverse threshold!</p>;
        case 'incorrect-safe':
            return <p className="status-message warning">Danger! Increase voltage to see failure.</p>;
        case 'running':
             return <p className="status-message">Current is flowing...</p>;
        default:
            return <p className="status-message">Circuit is ready. Close the switch to begin.</p>;
    }
  };

  return (
    <div className="container">
      <h1>Polarized Capacitor Simulation</h1>
      <p>Set the parameters, flip the capacitor's polarity if you dare, then close the switch to see the result.</p>
      
      {/* Audio element for the blast sound with a valid, non-corrupted source */}
      <audio ref={audioRef} src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAC/ADIAVwCEAI4AogCrAG0AewBvAFUASQBEAD8AQAAtACgAKQAlABwAGQAWABMAEgAOAA0ADAALAAoACgAKAAkACQAJAAgABwAHAAgACQAKAAsADAAOAA8AFAAVABcAGgAbAB0AHwAhACIAJAAmACgAKgAqACoAKQAoACYAJAAhAB4AGwAZABcAFQASAA4ACwAJAAcABQADAAEAAAAAAAIAAwAFAAcACQAOABIAGAAeACgAMgA7AEMAagCrANYA/wEBAgIDAwUGCQgKCwwODw8QEBEREhITExQVFhYXGBkaGxwdHh8gISIjJCUmJygpKiwsLS4vMDEyMzQ1&" preload="auto"></audio>

      <div className="parameter-controls">
        <div className="control-group">
          <label htmlFor="resistance-slider">Resistance: {resistance} Ω</label>
          <input 
              type="range" 
              id="resistance-slider"
              min="10" 
              max="990" 
              step="10"
              value={resistance}
              onChange={(e) => setResistance(parseInt(e.target.value))}
              disabled={simulationState !== 'initial'}
          />
        </div>
        <div className="control-group">
          <label htmlFor="voltage-slider">Voltage: {voltage} V</label>
          <input 
              type="range" 
              id="voltage-slider"
              min="1" 
              max="24" 
              step="1"
              value={voltage}
              onChange={(e) => setVoltage(parseInt(e.target.value))}
              disabled={!(simulationState === 'initial' || simulationState === 'incorrect-safe')}
          />
        </div>
      </div>

      <div className="circuit-container">
        <Battery voltage={voltage} />
        <Resistor resistance={resistance}/>
        <Switch isClosed={isSwitchClosed} onClick={handleSwitchToggle} />
        <Capacitor state={simulationState} isFlipped={!isPolarityCorrect} />

        {/* --- Wires --- */}
        <div className="wire w1"></div>
        <div className="wire w2"></div>
        <div className="wire w3"></div>
        <div className="wire w4"></div>
        <div className="wire w5"></div>
        <div className="wire w6"></div>
        <div className="wire w7"></div>
        <div className="wire w8"></div>
        <div className="wire w9"></div>
        <div className="wire w10"></div>
        
        <CurrentFlow isVisible={simulationState === 'running' || simulationState === 'correct'} />
      </div>

      {getStatusMessage()}

      <div className="threshold-display">
          <p>
              Reverse Blast Threshold: <strong>{blastThresholdVoltage.toFixed(1)} V</strong>
          </p>
          <span>(Increase resistance to increase the threshold)</span>
      </div>

      <div className="controls">
          {simulationState === 'initial' || simulationState === 'incorrect-safe' ? (
              <button className="btn-flip" onClick={handlePolarityFlip} disabled={simulationState !== 'initial'}>Flip Polarity</button>
          ) : (
             <button className="btn-reset" onClick={handleReset}>Reset Simulation</button>
          )}
      </div>

    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);