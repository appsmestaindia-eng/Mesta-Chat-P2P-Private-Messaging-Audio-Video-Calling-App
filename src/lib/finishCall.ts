/**
 * Records the end of a call that is already over on this phone. Hanging up
 * must never wait for the network: the microphone, the camera and a shared
 * screen are stopped first, and the server is told as soon as it can be.
 */
export async function finishOnServer(
  save: () => Promise<unknown>,
  delays = [1000, 3000, 8000, 20000],
): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await save();
      return;
    } catch (error) {
      if (attempt >= delays.length) {
        console.error('call end not saved', error);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
}
