import MessagesPage from '../candidate/MessagesPage';

// Messaging is role-agnostic (GET/POST /api/messages/*); the candidate
// MessagesPage adapts its copy from the signed-in user's role.
export default function RecruiterMessagesPage() {
  return <MessagesPage />;
}
