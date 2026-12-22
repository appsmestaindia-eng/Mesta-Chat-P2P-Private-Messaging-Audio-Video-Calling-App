import { useLocation } from 'react-router-dom';

/**
 * Whether the current route is the chat room that owns the active call.
 *
 * The call overlays are mounted in AppLayout, so they survive in-app
 * navigation. That is what makes automatic floating possible: the call keeps
 * running, and only the presentation changes when the route stops matching.
 */
export function isCallScreenPath(
  pathname: string,
  conversationId: string | null | undefined,
): boolean {
  if (!conversationId) return false;
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === `/app/chats/${conversationId}`;
}

/**
 * A call floats automatically once it is connected and the user has navigated
 * away from its chat room. Before the call is active the full screen is always
 * shown, so accepting a call from a notification or the chats list still lands
 * on the complete call interface.
 */
export function shouldAutoFloat(phase: string, onCallScreen: boolean): boolean {
  return phase === 'active' && !onCallScreen;
}

/**
 * The route that owns a call. Expand navigates here from any section, so the
 * call un-floats without the user first returning to the Chats list.
 */
export function callRoomPath(conversationId: string | null | undefined): string | null {
  if (!conversationId) return null;
  return `/app/chats/${conversationId}`;
}

export function useIsOnCallScreen(conversationId: string | null | undefined): boolean {
  const { pathname } = useLocation();
  return isCallScreenPath(pathname, conversationId);
}
