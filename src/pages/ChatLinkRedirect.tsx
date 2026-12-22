import { Navigate, useParams } from 'react-router-dom';

/**
 * `/chat/:conversationId` is the form Android and shared links use. It carries
 * no screen of its own — it rewrites to the canonical `/app?chat=` form so the
 * login guard can send the user back to the same target after signing in.
 */
export default function ChatLinkRedirect() {
  const { conversationId = '' } = useParams();
  return <Navigate to={`/app?chat=${encodeURIComponent(conversationId)}`} replace />;
}
