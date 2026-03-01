import useAuthStore from "../store/useAuthStore";
import toast from "react-hot-toast";

const HomePage = () => {
  const { user, logout } = useAuthStore();

  const handleLogout = async () => {
    await logout();
    toast.success("ออกจากระบบสำเร็จ");
  };

  return (
    <div className="min-h-screen bg-base-200 p-8">
      <div className="max-w-2xl mx-auto">
        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <h2 className="card-title text-2xl">ยินดีต้อนรับ! 🎉</h2>

            <div className="flex items-center gap-4 my-4">
              {user?.profile_image && (
                <div className="avatar">
                  <div className="w-16 rounded-full">
                    <img src={user.profile_image} alt={user.username} />
                  </div>
                </div>
              )}
              <div>
                <p className="text-lg font-bold">{user?.username}</p>
                <p className="text-base-content/60">{user?.email}</p>
                <div className="badge badge-primary mt-1">{user?.role}</div>
              </div>
            </div>

            <div className="divider"></div>

            <div className="overflow-x-auto">
              <table className="table">
                <tbody>
                  <tr>
                    <td className="font-bold">User ID</td>
                    <td>{user?.user_id}</td>
                  </tr>
                  <tr>
                    <td className="font-bold">Email</td>
                    <td>{user?.email}</td>
                  </tr>
                  <tr>
                    <td className="font-bold">Username</td>
                    <td>{user?.username}</td>
                  </tr>
                  <tr>
                    <td className="font-bold">Role</td>
                    <td>{user?.role}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="card-actions justify-end mt-4">
              <button onClick={handleLogout} className="btn btn-error">
                ออกจากระบบ
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
