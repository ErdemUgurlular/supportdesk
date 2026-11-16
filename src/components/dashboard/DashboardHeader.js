export default function DashboardHeader({ user }) {
  return (
    <header>
      <h1>Welcome, {user.name}</h1>
    </header>
  );
}
