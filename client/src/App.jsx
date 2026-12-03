import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Products from './pages/Products.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Orders from './pages/Orders.jsx';
import MyProducts from './pages/MyProducts.jsx';
import FundingBoard from './pages/FundingBoard.jsx';
import FundingDetail from './pages/FundingDetail.jsx';
import Profile from './pages/Profile.jsx';
import Admin from './pages/Admin.jsx';

function Protected({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <header className="nav">
        <Link to="/" className="brand">🌾 FarmDirect</Link>
        <nav>
          <NavLink to="/" end>Marketplace</NavLink>
          {user && user.role !== 'admin' && <NavLink to="/funding">Funded Farming</NavLink>}
          {user && user.role !== 'admin' && <NavLink to="/orders">Orders</NavLink>}
          {user?.role === 'farmer' && <NavLink to="/my-products">My Products</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin">Verifications</NavLink>}
          {user && user.role !== 'admin' && <NavLink to="/profile">Profile</NavLink>}
        </nav>
        <div className="nav-right">
          {user ? (
            <>
              <span className="muted">{user.name} · {user.role}</span>
              <button className="btn ghost small" onClick={() => { logout(); navigate('/'); }}>Log out</button>
            </>
          ) : (
            <>
              <Link className="btn ghost small" to="/login">Log in</Link>
              <Link className="btn small" to="/register">Sign up</Link>
            </>
          )}
        </div>
      </header>

      <main className="container">
        <Routes>
          <Route path="/" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/orders" element={<Protected roles={['farmer', 'customer']}><Orders /></Protected>} />
          <Route path="/my-products" element={<Protected roles={['farmer']}><MyProducts /></Protected>} />
          <Route path="/funding" element={<Protected roles={['farmer', 'customer']}><FundingBoard /></Protected>} />
          <Route path="/funding/:id" element={<Protected><FundingDetail /></Protected>} />
          <Route path="/profile" element={<Protected roles={['farmer', 'customer']}><Profile /></Protected>} />
          <Route path="/admin" element={<Protected roles={['admin']}><Admin /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
