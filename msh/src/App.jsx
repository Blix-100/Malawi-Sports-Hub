import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import { Sport, Competitions } from './pages/Sport';
import Competition from './pages/Competition';
import Team from './pages/Team';
import Player from './pages/Player';
import Match from './pages/Match';
import Watch from './pages/Watch';
import Leaderboards from './pages/Leaderboards';
import { NewsList, NewsItem } from './pages/News';
import Scouts from './pages/Scouts';
import Login from './pages/Login';
import Admin from './admin/Admin';
export default function App() {
  return <Routes><Route element={<Layout />}>
    <Route index element={<Home />} />
    <Route path="sport/:slug" element={<Sport />} /><Route path="competitions" element={<Competitions />} />
    <Route path="competition/:slug" element={<Competition />} />
    <Route path="team/:slug" element={<Team />} /><Route path="player/:slug" element={<Player />} /><Route path="match/:id" element={<Match />} />
    <Route path="watch/:tab?" element={<Watch />} /><Route path="leaderboards" element={<Leaderboards />} />
    <Route path="news" element={<NewsList />} /><Route path="news/:slug" element={<NewsItem />} />
    <Route path="scouts" element={<Scouts />} /><Route path="login" element={<Login />} />
    <Route path="admin/*" element={<Admin />} />
    <Route path="*" element={<div className="empty">Page not found.</div>} />
  </Route></Routes>;
}
