// Code-driven walk/idle. Mutates limb rotations + torso bob each frame.
export function animateCharacter(parts, { moving, elapsed }) {
  const f = moving ? 8 : 2;
  const amp = moving ? 0.6 : 0.06;
  const s = Math.sin(elapsed * f);
  parts.legL.rotation.x = s * amp;
  parts.legR.rotation.x = -s * amp;
  parts.armL.rotation.x = -s * amp * 0.8;
  parts.armR.rotation.x = s * amp * 0.8;
  parts.torso.position.y = 1.0 + Math.abs(Math.sin(elapsed * f)) * (moving ? 0.05 : 0.015);
}
