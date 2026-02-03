// src/app/page.js
"use client";
import { useState, useEffect, useRef } from "react";


const strings = [
  { name: "E", baseFreq: 82.41 },
  { name: "A", baseFreq: 110.0 },
  { name: "D", baseFreq: 146.83 },
  { name: "G", baseFreq: 196.0 },
  { name: "B", baseFreq: 246.94 },
  { name: "e", baseFreq: 329.63 },
];


const FRETS = 22;
const SEMITONE_RATIO = Math.pow(2, 1 / 12);


// Keyboard mapping for frets 0-11
const KEYBOARD_MAP = {
  // E String: 1234
  '1': { stringIndex: 0, fret: 0 },
  '2': { stringIndex: 0, fret: 1 },
  '3': { stringIndex: 0, fret: 2 },
  '4': { stringIndex: 0, fret: 3 },
  '5': { stringIndex: 0, fret: 4 },
  '6': { stringIndex: 0, fret: 5 },
  '7': { stringIndex: 0, fret: 6 },
  '8': { stringIndex: 0, fret: 7 },
  '9': { stringIndex: 0, fret: 8 },
  '0': { stringIndex: 0, fret: 9 },
  '-': { stringIndex: 0, fret: 10 },
  '=': { stringIndex: 0, fret: 11 },
  
  // A String: QWER
  'q': { stringIndex: 1, fret: 0 },
  'w': { stringIndex: 1, fret: 1 },
  'e': { stringIndex: 1, fret: 2 },
  'r': { stringIndex: 1, fret: 3 },
  't': { stringIndex: 1, fret: 4 },
  'y': { stringIndex: 1, fret: 5 },
  'u': { stringIndex: 1, fret: 6 },
  'i': { stringIndex: 1, fret: 7 },
  'o': { stringIndex: 1, fret: 8 },
  'p': { stringIndex: 1, fret: 9 },
  '[': { stringIndex: 1, fret: 10 },
  ']': { stringIndex: 1, fret: 11 },
  
  // D String: ASDF
  'a': { stringIndex: 2, fret: 0 },
  's': { stringIndex: 2, fret: 1 },
  'd': { stringIndex: 2, fret: 2 },
  'f': { stringIndex: 2, fret: 3 },
  'g': { stringIndex: 2, fret: 4 },
  'h': { stringIndex: 2, fret: 5 },
  'j': { stringIndex: 2, fret: 6 },
  'k': { stringIndex: 2, fret: 7 },
  'l': { stringIndex: 2, fret: 8 },
  ';': { stringIndex: 2, fret: 9 },
  "\'": { stringIndex: 2, fret: 10 },
  '#': { stringIndex: 2, fret: 11 },
};


function frequencyAtFret(baseFreq, fret) {
  return baseFreq * Math.pow(SEMITONE_RATIO, fret);
}



export default function Page() {
  const [pressedSet, setPressedSet] = useState(new Set());
  const [capsLock, setCapsLock] = useState(false);
  const [numLock, setNumLock] = useState(false);
  const audioCtxRef = useRef(null);
  const activeOscillatorsRef = useRef(new Set());

  function addPressed(noteId) {
    setPressedSet(prev => {
    const newSet = new Set(prev);
    newSet.add(noteId);
    return newSet;
  });
  }

  function removePressed(noteId) {
    setPressedSet(prev => {
      const newSet = new Set(prev);
      newSet.delete(noteId);
      return newSet;
    });
  }

  // Initialize AudioContext once
  useEffect(() => {
    audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    
    return () => {
      // Cleanup on unmount
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
      }
    };
  }, []);

  


  function playNote(frequency) {
    if (!audioCtxRef.current) return;


    const audioCtx = audioCtxRef.current;
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();


    oscillator.type = "sawtooth";
    oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);


    // Pluck-like envelope
    gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, audioCtx.currentTime + 0.01); // attack
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4); // decay


    oscillator.connect(gain).connect(audioCtx.destination);
    
    // Track active oscillators
    activeOscillatorsRef.current.add(oscillator);
    
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.5);
    
    // Clean up oscillator reference when it ends
    oscillator.onended = () => {
      activeOscillatorsRef.current.delete(oscillator);
    };
  }


  // Handle keyboard events
  useEffect(() => {
    function handleKeyDown(event) {
      // Check for modifier keys
      if (event.getModifierState('CapsLock') !== capsLock) {
        setCapsLock(event.getModifierState('CapsLock'));
      }
      if (event.getModifierState('NumLock') !== numLock) {
        setNumLock(event.getModifierState('NumLock'));
      }


      const key = event.key.toLowerCase();
      var mapping = KEYBOARD_MAP[key];

      if (!mapping) {
        mapping = KEYBOARD_MAP[event.code];
      }
      
      if (mapping) {
        event.preventDefault();
        
        let { stringIndex, fret } = mapping;
        
        // Apply modifiers
        if (numLock) {
          stringIndex += 3; // Switch to higher strings (G, B, e)
        }
        if (capsLock) {
          fret += 12; // Add 12 frets (one octave)
        }
        
        // Ensure we don't exceed available strings or frets
        if (stringIndex >= strings.length || fret > FRETS) return;
        
        const string = strings[stringIndex];
        const freq = frequencyAtFret(string.baseFreq, fret);
        const noteId = `${string.name}${fret}`;
        
        addPressed(noteId);
        playNote(freq);
        setTimeout(() => removePressed(noteId), 200);
      }
    }


    function handleKeyUp(event) {
      // Update modifier key states
      if (event.getModifierState('CapsLock') !== capsLock) {
        setCapsLock(event.getModifierState('CapsLock'));
      }
      if (event.getModifierState('NumLock') !== numLock) {
        setNumLock(event.getModifierState('NumLock'));
      }
    }


    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [capsLock, numLock]);


  return (
    <main className="bg-black text-white min-h-screen p-4 overflow-x-auto">
      <h1 className="text-2xl font-bold mb-4 text-center">🎸 Virtual Guitar</h1>
      
      {/* Status indicators */}
      <div className="mb-4 text-center text-sm">
        <span className={`mr-4 ${capsLock ? 'text-green-400' : 'text-gray-500'}`}>
          CAPS: {capsLock ? 'ON (+12 frets)' : 'OFF'}
        </span>
        <span className={`${numLock ? 'text-green-400' : 'text-gray-500'}`}>
          NUM: {numLock ? 'ON (High strings)' : 'OFF (Low strings)'}
        </span>
      </div>


      {/* Keyboard mapping guide */}
      <div className="mb-4 text-xs text-gray-400 text-center">
        <p>Keyboard: | 1-9 0 - (E string) | A Q-P [ (A string) | Z S-L ; ' Enter (D string)</p>
        <p>Use CAPS LOCK for +12 frets, NUM LOCK for high strings (G, B, e)</p>
      </div>
      
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${FRETS + 1}, minmax(50px, 1fr))` }}>
        {strings.map((string, stringIndex) =>
          Array.from({ length: FRETS + 1 }, (_, fret) => {
            const freq = frequencyAtFret(string.baseFreq, fret);
            const label = fret === 0 ? string.name : fret;


            return (
              <button
                key={`${string.name}-${fret}`}
                onClick={() => {
                  const noteId = `${string.name}${fret}`;
                  addPressed(noteId);
                  playNote(freq);
                  setTimeout(() => removePressed(noteId), 200);
                }}
                className={`bg-gray-800 border border-gray-600 p-2 rounded text-sm hover:bg-blue-700 transition ${
                  pressedSet.has(`${string.name}${fret}`) 
                    ? "bg-blue-600 !bg-yellow-400 text-black font-bold shadow" 
                    : ""
                }`}
              >
                {label}
              </button>
            );
          })
        )}
      </div>
    </main>
  );
}