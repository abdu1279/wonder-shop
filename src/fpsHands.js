// First-Person Kenney Hands Controller
// Uses ONLY the exact Kenney modular character PNGs:
// - PNG/Shirts/Green/greenArm_short.png (behind)
// - PNG/Skin/Tint 1/tint1_arm.png       (middle)
// - PNG/Skin/Tint 1/tint1_hand.png      (front)
// Preserves original Kenney proportions with zero stretching, clipping, or floating.

export class FpsHandsController {
  constructor(rootEl) {
    this.root = rootEl;
    this.leftAnchor = rootEl.querySelector('#hand-left-anchor');
    this.rightAnchor = rootEl.querySelector('#hand-right-anchor');
    this.leftArm = rootEl.querySelector('#hand-left-arm');
    this.rightArm = rootEl.querySelector('#hand-right-arm');
    this.leftWrist = rootEl.querySelector('#hand-left-wrist');
    this.rightWrist = rootEl.querySelector('#hand-right-wrist');

    this.walkPhase = 0;
    this.walkBlend = 0; // Eased 0..1 amplitude; stops smoothly when player stops
    this.interactTimer = 0;
    this.holdingItem = false;
    this.holdBlend = 0;

    this.baseArmRotDeg = -86; // Angles Kenney arm upward & inward from bottom edge
    this.applyTransforms(0, 0, 0, 0);
  }

  setHolding(isHolding) {
    this.holdingItem = Boolean(isHolding);
  }

  triggerInteract() {
    this.interactTimer = 1.0;
  }

  /**
   * @param {number} dt - delta time in seconds
   * @param {number} moveSpeedRatio - 0 when stationary, up to 1 when walking
   * @returns {{ camBobY: number, camBobX: number }} camera bob offsets synced to walk cycle
   */
  update(dt, moveSpeedRatio) {
    const clampedDt = Math.min(dt, 0.05);
    const isMoving = moveSpeedRatio > 0.02;

    // Smooth exponential easing in & out so movement starts and stops naturally
    const targetBlend = isMoving ? Math.min(1, moveSpeedRatio) : 0;
    const easeRate = isMoving ? 9.5 : 8.0;
    this.walkBlend += (targetBlend - this.walkBlend) * (1 - Math.exp(-clampedDt * easeRate));
    if (this.walkBlend < 0.001 && !isMoving) {
      this.walkBlend = 0;
    }

    // Smoothly advance stride phase only while moving / settling
    if (this.walkBlend > 0.001) {
      const strideFreq = 8.4; // natural brisk walk cadence
      this.walkPhase += clampedDt * strideFreq * (0.45 + 0.55 * this.walkBlend);
    }

    // Smoothly ease right-hand hold posture when carrying a food item
    const targetHold = this.holdingItem ? 1 : 0;
    this.holdBlend += (targetHold - this.holdBlend) * (1 - Math.exp(-clampedDt * 10));

    // Decay interact reach impulse
    if (this.interactTimer > 0) {
      this.interactTimer = Math.max(0, this.interactTimer - clampedDt * 4.2);
    }
    // Smooth sine-bell curve for interact nudge
    const interactCurve = Math.sin(this.interactTimer * Math.PI);

    // Compute camera bob synced to the exact same walkPhase
    const camBobY = Math.abs(Math.sin(this.walkPhase)) * 0.052 * this.walkBlend;
    const camBobX = Math.cos(this.walkPhase) * 0.022 * this.walkBlend;

    this.applyTransforms(this.walkPhase, this.walkBlend, this.holdBlend, interactCurve);
    return { camBobY, camBobX };
  }

  applyTransforms(phase, blend, holdBlend, interactCurve) {
    // Alternating arm sway: left and right are 180 degrees (PI) out of phase
    const leftPhase = phase;
    const rightPhase = phase + Math.PI;

    // Smooth eased amplitude (smoothstep-like feel)
    const b = blend * blend * (3 - 2 * blend);

    // Left arm motion
    const leftY = (Math.sin(leftPhase * 2) * 5.5 + Math.sin(leftPhase) * 9.5) * b;
    const leftX = Math.cos(leftPhase) * 10.5 * b;
    const leftArmRot = this.baseArmRotDeg + Math.sin(leftPhase) * 4.8 * b;
    const leftWristRot = Math.cos(leftPhase - 0.35) * 7.5 * b;

    // Right arm motion (alternating phase + subtle lift when holding an item or interacting)
    const rightY =
      (Math.sin(rightPhase * 2) * 5.5 + Math.sin(rightPhase) * 9.5) * b -
      holdBlend * 14 -
      interactCurve * 24;
    const rightX =
      Math.cos(rightPhase) * 10.5 * b -
      holdBlend * 10 -
      interactCurve * 14;
    const rightArmRot =
      this.baseArmRotDeg +
      Math.sin(rightPhase) * 4.8 * b +
      holdBlend * 6 +
      interactCurve * 11;
    const rightWristRot =
      Math.cos(rightPhase - 0.35) * 7.5 * b -
      holdBlend * 10 -
      interactCurve * 14;

    this.leftAnchor.style.transform = `translate3d(${leftX.toFixed(2)}px, ${leftY.toFixed(2)}px, 0)`;
    this.leftArm.style.transform = `rotate(${leftArmRot.toFixed(2)}deg)`;
    this.leftWrist.style.transform = `rotate(${leftWristRot.toFixed(2)}deg)`;

    // Right anchor is horizontally mirrored so the Kenney arm mirrors cleanly
    this.rightAnchor.style.transform = `scaleX(-1) translate3d(${(-rightX).toFixed(2)}px, ${rightY.toFixed(2)}px, 0)`;
    this.rightArm.style.transform = `rotate(${rightArmRot.toFixed(2)}deg)`;
    this.rightWrist.style.transform = `rotate(${rightWristRot.toFixed(2)}deg)`;
  }
}
