/** Tiny shared state between the hero buttons, the floating 3D robot and the chat assistant. */
export type RobotFocus = { x: number } | null

export const CHAT_OPEN_EVENT = 'urbanmind:chat-open'

export const robotBus: { focus: RobotFocus; progress: number; dark: boolean } = {
  /** -1..1 horizontal target (inside the hero stage) the robot should walk to. */
  focus: null,
  /** 0 = standing in the hero section, 1 = docked bottom right as the chat launcher. */
  progress: 0,
  dark: false,
}
