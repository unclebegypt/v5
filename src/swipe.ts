export type SwipePoint = Pick<
  PointerEvent,
  "pointerId" | "pointerType" | "clientX" | "clientY" | "timeStamp"
>;

// Only a deliberate sideways motion owns a gesture. Leave pan-y to the browser.
export class Swipe {
  readonly id: number;
  private x: number;
  private y: number;
  private time: number;
  private lastX: number;
  private speed = 0;
  private rollingSpeed = 0;
  readonly touch: boolean;
  axis: "pending" | "horizontal" | "vertical" = "pending";
  distance = 0;
  constructor(event: SwipePoint) {
    this.id = event.pointerId;
    this.touch = event.pointerType === "touch";
    this.x = this.lastX = event.clientX;
    this.y = event.clientY;
    this.time = event.timeStamp;
  }
  get velocity() {
    return this.rollingSpeed;
  }
  update(event: SwipePoint) {
    const dt = event.timeStamp - this.time;
    const dx = this.x - event.clientX,
      dy = Math.abs(this.y - event.clientY);
    if (dt > 0 && (event.clientX !== this.lastX || dt > 70)) {
      this.speed =
        dt > 140 ? 0 : (this.lastX - event.clientX) / Math.max(8, dt);
      // Smooth uneven event spacing, but stop immediately on a hold or reversal.
      this.rollingSpeed = this.speed * this.rollingSpeed > 0
        ? (this.speed + this.rollingSpeed) / 2
        : this.speed;
      this.time = event.timeStamp;
      this.lastX = event.clientX;
    }
    if (
      this.axis === "pending" &&
      Math.max(Math.abs(dx), dy) >= (this.touch ? 9 : 5)
    ) {
      this.axis = Math.abs(dx) > dy * 1.25 ? "horizontal" : "vertical";
    }
    this.distance = dx;
  }
  direction() {
    if (this.axis !== "horizontal") return 0;
    const dx = this.distance;
    const flick =
      this.touch && Math.abs(dx) >= 18 && this.speed * Math.sign(dx) > 0.38;
    return Math.abs(dx) >= (this.touch ? 32 : 36) || flick ? Math.sign(dx) : 0;
  }
}
