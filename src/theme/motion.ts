import { keyframes } from 'styled-components';

export const spin = keyframes`to { transform: rotate(360deg); }`;
export const float = keyframes`0%, 100% { transform: translateY(0); } 50% { transform: translateY(-12px); }`;
export const floatTilt = keyframes`0%, 100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(14px) rotate(8deg); }`;
export const bob = keyframes`0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); }`;
export const hang = keyframes`0%, 100% { transform: translateY(0) rotate(-1.5deg); } 50% { transform: translateY(-10px) rotate(1.5deg); }`;
export const drift = keyframes`0%, 100% { transform: translateX(-6px); } 50% { transform: translateX(6px); }`;
export const lanes = keyframes`to { transform: translateY(80px); }`;
export const skyline = keyframes`to { transform: translateX(-346px); }`;
export const sheetUp = keyframes`from { transform: translateY(70px); } to { transform: none; }`;
export const pop = keyframes`0% { transform: scale(1); } 35% { transform: scale(1.28); } 100% { transform: scale(1); }`;
export const flyIn = keyframes`
  0% { transform: translate(150px, -150px) scale(1.5) rotate(-60deg); }
  70% { transform: translate(0, 0) scale(1.15) rotate(8deg); }
  100% { transform: none; }
`;
export const nod = keyframes`0%, 100% { transform: rotate(0); } 30% { transform: rotate(-9deg) scale(1.05); } 65% { transform: rotate(8deg) scale(1.05); }`;
export const shake = keyframes`0%, 100% { transform: none; } 20%, 60% { transform: translateX(-7px); } 40%, 80% { transform: translateX(7px); }`;
export const dropIn = keyframes`0% { transform: translateY(-150px); } 60% { transform: translateY(8px); } 80% { transform: translateY(-7px); } 100% { transform: none; }`;
export const panelUp = keyframes`from { transform: translateY(40px); } to { transform: none; }`;
export const sway = keyframes`0%, 100% { transform: rotate(-3deg); } 50% { transform: translateY(-9px) rotate(3deg); }`;
export const hello = keyframes`0% { transform: translateY(120px) rotate(-8deg); } 55% { transform: translateY(-10px) rotate(4deg); } 100% { transform: none; }`;
export const talk = keyframes`from { transform: scale(0.94); } to { transform: none; }`;
export const hush = keyframes`0%, 100% { transform: scaleY(0.3); } 50% { transform: scaleY(0.42); }`;
export const listening = keyframes`0%, 100% { transform: scaleY(0.25); } 50% { transform: scaleY(1); }`;
export const thinking = keyframes`0%, 100% { transform: translateY(0) rotate(-1.5deg); } 50% { transform: translateY(-6px) rotate(2deg); }`;
export const rise = keyframes`from { transform: translateY(16px); } to { transform: none; }`;
export const hunt = keyframes`0%, 100% { transform: translate(-14px, 0) rotate(-6deg); } 50% { transform: translate(14px, -8px) rotate(8deg); }`;
export const turnLeft = keyframes`0%, 100% { transform: rotateY(-24deg) translateY(0); } 50% { transform: rotateY(12deg) translateY(-8px); }`;
export const turnRight = keyframes`0%, 100% { transform: rotateY(18deg) translateY(-6px); } 50% { transform: rotateY(-18deg) translateY(2px); }`;
export const ring = keyframes`0%, 60%, 100% { transform: rotate(0); } 10%, 30%, 50% { transform: rotate(11deg); } 20%, 40% { transform: rotate(-11deg); }`;
export const swing = keyframes`0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); }`;
export const rock = keyframes`0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); }`;
export const snap = keyframes`0% { transform: scale(0.7) rotate(-14deg); } 60% { transform: scale(1.1) rotate(6deg); } 100% { transform: none; }`;
export const soundBar = keyframes`0%, 100% { transform: scaleY(0.3); } 50% { transform: scaleY(1); }`;
export const bobTilt = keyframes`0%, 100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-14px) rotate(2deg); }`;
export const road = keyframes`from { background-position: 0 34%, 0 0; } to { background-position: -320px 34%, 0 0; }`;
export const popIn = keyframes`0% { transform: scale(0.4); } 60% { transform: scale(1.12); } 100% { transform: scale(1); }`;
export const swapIn = keyframes`from { transform: translateX(70px) rotate(14deg); } to { transform: none; }`;
export const unfold = keyframes`from { transform: translateY(-10px); } to { transform: none; }`;
export const flyOff = keyframes`0% { transform: none; } 30% { transform: translate(-30px, 20px) rotate(-10deg); } 100% { transform: translate(60px, -30px) rotate(8deg) scale(0.86); }`;
export const bobSmall = keyframes`0%, 100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-10px) rotate(2deg); }`;
export const standUp = keyframes`from { transform: perspective(1200px) rotateX(26deg) scale(0.9); } to { transform: perspective(1200px); }`;
export const popOut = keyframes`from { opacity: 0; transform: perspective(500px) translateY(-26px) rotateX(-50deg) scale(0.5); } to { opacity: 1; transform: perspective(500px); }`;
