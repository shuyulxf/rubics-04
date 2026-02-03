// src/app/page.js
'use client';
import { useState, useEffect, useRef } from 'react';

const TUNINGS = {
	'drop A': [
		{ name: 'A', baseFreq: 55.0 },
		{ name: 'E', baseFreq: 82.41 },
		{ name: 'A', baseFreq: 110.0 },
		{ name: 'D', baseFreq: 146.83 },
		{ name: 'F#', baseFreq: 185.0 },
		{ name: 'B', baseFreq: 246.94 },
	],
	'drop B': [
		{ name: 'B', baseFreq: 61.74 },
		{ name: 'F#', baseFreq: 92.5 },
		{ name: 'B', baseFreq: 123.47 },
		{ name: 'E', baseFreq: 164.81 },
		{ name: 'G#', baseFreq: 207.65 },
		{ name: 'C#', baseFreq: 277.18 },
	],
	'drop C': [
		{ name: 'C', baseFreq: 65.41 },
		{ name: 'G', baseFreq: 98.0 },
		{ name: 'C', baseFreq: 130.81 },
		{ name: 'F', baseFreq: 174.61 },
		{ name: 'A', baseFreq: 220.0 },
		{ name: 'D', baseFreq: 293.66 },
	],
	'drop C#': [
		{ name: 'C#', baseFreq: 69.3 },
		{ name: 'G#', baseFreq: 103.83 },
		{ name: 'C#', baseFreq: 138.59 },
		{ name: 'F#', baseFreq: 185.0 },
		{ name: 'A#', baseFreq: 233.08 },
		{ name: 'D#', baseFreq: 311.13 },
	],
	'drop D': [
		{ name: 'D', baseFreq: 73.42 },
		{ name: 'A', baseFreq: 110.0 },
		{ name: 'D', baseFreq: 146.83 },
		{ name: 'G', baseFreq: 196.0 },
		{ name: 'B', baseFreq: 246.94 },
		{ name: 'E', baseFreq: 329.63 },
	],
	'E standard': [
		{ name: 'E', baseFreq: 82.41 },
		{ name: 'A', baseFreq: 110.0 },
		{ name: 'D', baseFreq: 146.83 },
		{ name: 'G', baseFreq: 196.0 },
		{ name: 'B', baseFreq: 246.94 },
		{ name: 'E', baseFreq: 329.63 },
	],
};

const FRETS = 22;
const SEMITONE_RATIO = Math.pow(2, 1 / 12);

// Keyboard mapping for frets 0-11
const KEYBOARD_MAP = {
	// E String: 1234
	1: { stringIndex: 0, fret: 0 },
	2: { stringIndex: 0, fret: 1 },
	3: { stringIndex: 0, fret: 2 },
	4: { stringIndex: 0, fret: 3 },
	5: { stringIndex: 0, fret: 4 },
	6: { stringIndex: 0, fret: 5 },
	7: { stringIndex: 0, fret: 6 },
	8: { stringIndex: 0, fret: 7 },
	9: { stringIndex: 0, fret: 8 },
	0: { stringIndex: 0, fret: 9 },
	'-': { stringIndex: 0, fret: 10 },
	'=': { stringIndex: 0, fret: 11 },

	// A String: QWER
	q: { stringIndex: 1, fret: 0 },
	w: { stringIndex: 1, fret: 1 },
	e: { stringIndex: 1, fret: 2 },
	r: { stringIndex: 1, fret: 3 },
	t: { stringIndex: 1, fret: 4 },
	y: { stringIndex: 1, fret: 5 },
	u: { stringIndex: 1, fret: 6 },
	i: { stringIndex: 1, fret: 7 },
	o: { stringIndex: 1, fret: 8 },
	p: { stringIndex: 1, fret: 9 },
	'[': { stringIndex: 1, fret: 10 },
	']': { stringIndex: 1, fret: 11 },

	// D String: ASDF
	a: { stringIndex: 2, fret: 0 },
	s: { stringIndex: 2, fret: 1 },
	d: { stringIndex: 2, fret: 2 },
	f: { stringIndex: 2, fret: 3 },
	g: { stringIndex: 2, fret: 4 },
	h: { stringIndex: 2, fret: 5 },
	j: { stringIndex: 2, fret: 6 },
	k: { stringIndex: 2, fret: 7 },
	l: { stringIndex: 2, fret: 8 },
	';': { stringIndex: 2, fret: 9 },
	"\'": { stringIndex: 2, fret: 10 },
	'#': { stringIndex: 2, fret: 11 },
};

function frequencyAtFret(baseFreq, fret) {
	return baseFreq * Math.pow(SEMITONE_RATIO, fret);
}

function createDistortionCurve(amount) {
	const samples = 44100;
	const curve = new Float32Array(samples);
	const deg = Math.PI / 180;
	const k = typeof amount === 'number' ? amount : 0;
	for (let i = 0; i < samples; ++i) {
		const x = (i * 2) / samples - 1;
		curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
	}
	return curve;
}

export default function Page() {
	const [pressedSet, setPressedSet] = useState(new Set());
	const [capsLock, setCapsLock] = useState(false);
	const [numLock, setNumLock] = useState(false);
	const [tuningName, setTuningName] = useState('E standard');
	const audioCtxRef = useRef(null);
	const activeOscillatorsRef = useRef(new Set());
	const strings = TUNINGS[tuningName];

	function addPressed(noteId) {
		setPressedSet((prev) => {
			const newSet = new Set(prev);
			newSet.add(noteId);
			return newSet;
		});
	}

	function removePressed(noteId) {
		setPressedSet((prev) => {
			const newSet = new Set(prev);
			newSet.delete(noteId);
			return newSet;
		});
	}

	// Initialize AudioContext once
	useEffect(() => {
		audioCtxRef.current = new (
			window.AudioContext || window.webkitAudioContext
		)();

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
		if (audioCtx.state === 'suspended') {
			audioCtx.resume();
		}

		const oscillator1 = audioCtx.createOscillator();
		const oscillator2 = audioCtx.createOscillator();
		const preGain = audioCtx.createGain();
		const shaper = audioCtx.createWaveShaper();
		const lowpass = audioCtx.createBiquadFilter();
		const highpass = audioCtx.createBiquadFilter();
		const compressor = audioCtx.createDynamicsCompressor();
		const gain = audioCtx.createGain();

		oscillator1.type = 'sawtooth';
		oscillator2.type = 'sawtooth';
		oscillator1.frequency.setValueAtTime(frequency, audioCtx.currentTime);
		oscillator2.frequency.setValueAtTime(frequency, audioCtx.currentTime);
		oscillator1.detune.setValueAtTime(-4, audioCtx.currentTime);
		oscillator2.detune.setValueAtTime(4, audioCtx.currentTime);

		shaper.curve = createDistortionCurve(220);
		shaper.oversample = '4x';

		lowpass.type = 'lowpass';
		lowpass.frequency.setValueAtTime(4200, audioCtx.currentTime);
		lowpass.Q.setValueAtTime(0.7, audioCtx.currentTime);

		highpass.type = 'highpass';
		highpass.frequency.setValueAtTime(70, audioCtx.currentTime);
		highpass.Q.setValueAtTime(0.3, audioCtx.currentTime);

		compressor.threshold.setValueAtTime(-24, audioCtx.currentTime);
		compressor.knee.setValueAtTime(30, audioCtx.currentTime);
		compressor.ratio.setValueAtTime(8, audioCtx.currentTime);
		compressor.attack.setValueAtTime(0.003, audioCtx.currentTime);
		compressor.release.setValueAtTime(0.12, audioCtx.currentTime);

		preGain.gain.setValueAtTime(0.6, audioCtx.currentTime);

		gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
		gain.gain.exponentialRampToValueAtTime(0.15, audioCtx.currentTime + 0.008);
		gain.gain.exponentialRampToValueAtTime(0.05, audioCtx.currentTime + 0.25);
		gain.gain.exponentialRampToValueAtTime(0.02, audioCtx.currentTime + 0.9);
		gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.6);

		oscillator1.connect(preGain);
		oscillator2.connect(preGain);
		preGain.connect(shaper);
		shaper.connect(lowpass);
		lowpass.connect(highpass);
		highpass.connect(compressor);
		compressor.connect(gain);
		gain.connect(audioCtx.destination);

		const noiseBuffer = audioCtx.createBuffer(
			1,
			audioCtx.sampleRate * 0.04,
			audioCtx.sampleRate,
		);
		const noiseData = noiseBuffer.getChannelData(0);
		for (let i = 0; i < noiseData.length; i += 1) {
			noiseData[i] = Math.random() * 2 - 1;
		}
		const noiseSource = audioCtx.createBufferSource();
		const noiseGain = audioCtx.createGain();
		const noiseFilter = audioCtx.createBiquadFilter();
		noiseSource.buffer = noiseBuffer;
		noiseFilter.type = 'highpass';
		noiseFilter.frequency.setValueAtTime(1200, audioCtx.currentTime);
		noiseGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
		noiseGain.gain.exponentialRampToValueAtTime(
			0.06,
			audioCtx.currentTime + 0.005,
		);
		noiseGain.gain.exponentialRampToValueAtTime(
			0.001,
			audioCtx.currentTime + 0.04,
		);
		noiseSource.connect(noiseFilter);
		noiseFilter.connect(noiseGain);
		noiseGain.connect(compressor);

		activeOscillatorsRef.current.add(oscillator1);
		activeOscillatorsRef.current.add(oscillator2);
		activeOscillatorsRef.current.add(noiseSource);

		oscillator1.start();
		oscillator2.start();
		noiseSource.start();
		oscillator1.stop(audioCtx.currentTime + 1.8);
		oscillator2.stop(audioCtx.currentTime + 1.8);
		noiseSource.stop(audioCtx.currentTime + 0.05);

		oscillator1.onended = () => {
			activeOscillatorsRef.current.delete(oscillator1);
		};
		oscillator2.onended = () => {
			activeOscillatorsRef.current.delete(oscillator2);
		};
		noiseSource.onended = () => {
			activeOscillatorsRef.current.delete(noiseSource);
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
	}, [capsLock, numLock, strings]);

	return (
		<main className="bg-black text-white min-h-screen p-4 overflow-x-auto">
			<h1 className="text-2xl font-bold mb-4 text-center">🎸 Virtual Guitar</h1>

			<div className="mb-4 flex flex-col items-center gap-3 text-sm">
				<div className="flex flex-wrap items-center justify-center gap-3">
					<span className="text-gray-400">Tuning</span>
					<select
						value={tuningName}
						onChange={(event) => setTuningName(event.target.value)}
						className="bg-gray-900 border border-gray-700 text-white rounded px-3 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
					>
						{Object.keys(TUNINGS).map((name) => (
							<option
								key={name}
								value={name}
								className="bg-gray-900"
							>
								{name}
							</option>
						))}
					</select>
				</div>
				<div className="flex flex-wrap items-center justify-center gap-3">
					<span
						className={`mr-4 ${capsLock ? 'text-green-400' : 'text-gray-500'}`}
					>
						CAPS: {capsLock ? 'ON (+12 frets)' : 'OFF'}
					</span>
					<span className={`${numLock ? 'text-green-400' : 'text-gray-500'}`}>
						NUM: {numLock ? 'ON (High strings)' : 'OFF (Low strings)'}
					</span>
				</div>
			</div>

			{/* Keyboard mapping guide */}
			<div className="mb-4 text-xs text-gray-400 text-center">
				<p>
					Keyboard: | 1-9 0 - (E string) | A Q-P [ (A string) | Z S-L ; ' Enter
					(D string)
				</p>
				<p>Use CAPS LOCK for +12 frets, NUM LOCK for high strings (G, B, e)</p>
			</div>

			<div
				className="grid gap-2"
				style={{
					gridTemplateColumns: `repeat(${FRETS + 1}, minmax(50px, 1fr))`,
				}}
			>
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
										? 'bg-blue-600 !bg-yellow-400 text-black font-bold shadow'
										: ''
								}`}
							>
								{label}
							</button>
						);
					}),
				)}
			</div>
		</main>
	);
}
