import { useEffect, useState } from "react";
import { collection, addDoc, query, where, onSnapshot } from "firebase/firestore";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { auth, provider, db } from "../firebase";

function App() {
  const [user, setUser] = useState(null);
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [difficulty, setDifficulty] = useState("");
  const [assignments, setAssignments] = useState([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => setUser(currentUser));
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "assignments"), where("userId", "==", user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => setAssignments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))));
    return () => unsubscribe();
  }, [user]);

  const fileToBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = (err) => reject(err);
  });

  const getUrgencyFromAI = async (dl, diff) => {
    try {
      const prompt = `Assignment deadline: ${dl}\nDifficulty: ${diff}/10\nClassify urgency as LOW, MEDIUM, or HIGH and give one short advice.`;
      const res = await fetch("https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=AIzaSyB2YA0tk0jeiMAMhHQ-WsvhZpuuSsMYY2w", {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      if (!res.ok) throw new Error(`AI request failed: ${res.status}`);
      const data = await res.json();
      return data?.candidates?.[0]?.content?.parts?.map(p => p.text).join(' ') || 'MEDIUM';
    } catch (err) {
      console.error(err);
      return 'MEDIUM';
    }
  };

  const analyzeImage = async () => {
    if (!imageFile) return;
    setAnalyzing(true);
    try {
      await fileToBase64(imageFile); // placeholder
      const name = imageFile.name.toLowerCase();
      if (name.includes('assignment') || name.includes('os')) setDifficulty('7');
      else if (name.includes('lab')) setDifficulty('6');
      else setDifficulty('5');
    } catch (err) {
      console.error(err);
      alert('AI could not analyze image. Enter difficulty manually.');
    } finally {
      setAnalyzing(false);
    }
  };

  const addAssignment = async () => {
    if (!title || !deadline || !difficulty) return alert('Please fill title, deadline and difficulty.');
    if (!user) return alert('Please sign in to add assignments.');
    try {
      const aiResult = await getUrgencyFromAI(deadline, difficulty);
      await addDoc(collection(db, 'assignments'), { title, deadline, difficulty, aiResult, userId: user.uid, createdAt: new Date() });
      setTitle(''); setDeadline(''); setDifficulty(''); setImageFile(null); setImagePreview(null);
    } catch (err) { console.error(err); alert('Could not add assignment.'); }
  };

  const login = async () => { try { const result = await signInWithPopup(auth, provider); setUser(result.user); } catch (err) { console.error(err); alert('Sign in failed.'); } };
  const handleLogout = async () => { try { await signOut(auth); setUser(null); } catch (err) { console.error(err); } };

  const inputStyle = { width: '100%', padding: '12px', marginBottom: '12px', borderRadius: '10px', border: 'none', outline: 'none', fontSize: '14px' };

  const getReminderStatus = (dl) => { if (!dl) return { text: 'No deadline', color: '#6c757d' }; const today = new Date(); const dueDate = new Date(dl); today.setHours(0,0,0,0); dueDate.setHours(0,0,0,0); const diffDays = Math.floor((dueDate - today)/(1000*60*60*24)); if (diffDays<0) return {text:'⛔ Deadline passed', color:'#7f8c8d'}; if (diffDays===0) return {text:'🚨 Due TODAY', color:'#e74c3c'}; if (diffDays===1) return {text:'⚠️ Due TOMORROW', color:'#f39c12'}; if (diffDays<=3) return {text:'⏳ Due SOON', color:'#f1c40f'}; return {text:'✅ Plenty of time', color:'#2ecc71'} };
  const isDueToday = (dl) => { const today = new Date(); const due = new Date(dl); today.setHours(0,0,0,0); due.setHours(0,0,0,0); return due.getTime()===today.getTime(); };
  const isDueThisWeek = (dl) => { const today = new Date(); const due = new Date(dl); today.setHours(0,0,0,0); due.setHours(0,0,0,0); const diffDays = Math.ceil((due-today)/(1000*60*60*24)); return diffDays>0 && diffDays<=7 };

  const dueToday = assignments.filter(a=>a.deadline && isDueToday(a.deadline));
  const dueThisWeek = assignments.filter(a=>a.deadline && isDueThisWeek(a.deadline));

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Segoe UI', sans-serif" }}>
      {user ? (
        <div style={{ width: '420px', padding: '30px', borderRadius: '16px', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(14px)', boxShadow: '0 8px 32px rgba(0,0,0,0.25)', color: '#fff' }}>
          <h2 style={{ marginBottom: '5px' }}>📘 Deadline Assign AI</h2>
          <p style={{ opacity: 0.9, marginBottom: '20px' }}>Welcome, {user.displayName}</p>

          <button onClick={handleLogout} style={{ background: 'rgba(255,255,255,0.25)', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', marginBottom: '25px' }}>Logout</button>

          <h4 style={{ marginBottom: '15px' }}>✨ Add New Assignment</h4>
          <input type='text' placeholder='Assignment title' value={title} onChange={e=>setTitle(e.target.value)} style={inputStyle} />
          <input type='date' value={deadline} onChange={e=>setDeadline(e.target.value)} style={inputStyle} />
          <input type='number' min='1' max='10' placeholder='Difficulty (1–10)' value={difficulty} onChange={e=>setDifficulty(e.target.value)} style={inputStyle} />

          <input type='file' accept='image/*' onChange={e=>{ const file = e.target.files[0]; if(!file) return; setImageFile(file); setImagePreview(URL.createObjectURL(file)); }} style={{ marginBottom: '12px' }} />

          {imagePreview && <img src={imagePreview} alt='preview' style={{ width: '100%', borderRadius: '10px', marginBottom: '12px' }} />}

          <button onClick={analyzeImage} disabled={!imageFile || analyzing} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', background: '#222', color: '#fff', cursor: 'pointer', marginBottom: '10px' }}>{analyzing ? 'Analyzing with AI...' : 'Analyze Image with AI'}</button>

          <button onClick={addAssignment} style={{ width: '100%', padding: '12px', marginTop: '10px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #43cea2, #185a9d)', color: '#fff', fontSize: '15px', cursor: 'pointer', fontWeight: '600' }}>Add Assignment</button>

          <div style={{ marginTop: '25px' }}>
            <h4>Your Assignments</h4>

            <div style={{ marginBottom: '20px' }}>
              {dueToday.length>0 && (<div style={{ padding: '12px', borderRadius: '12px', background: '#ffe6e6', marginBottom: '10px' }}><strong>🚨 Due Today</strong>{dueToday.map(a=>(<p key={a.id}>• {a.title}</p>))}</div>)}
              {dueThisWeek.length>0 && (<div style={{ padding: '12px', borderRadius: '12px', background: '#fff6d6' }}><strong>⚠️ Due This Week</strong>{dueThisWeek.map(a=>(<p key={a.id}>• {a.title}</p>))}</div>)}
            </div>

            {assignments.length===0 && <p style={{ opacity: 0.8 }}>No assignments added yet.</p>}

            {assignments.map(a=>{ const reminder = getReminderStatus(a.deadline); return (<div key={a.id} style={{ marginTop: '12px', padding: '14px', borderRadius: '12px', background: 'rgba(255,255,255,0.2)' }}><strong>{a.title}</strong><p>📅 {a.deadline}</p><p>⚙ Difficulty: {a.difficulty}/10</p>{a.aiResult && <p>🧠 AI Insight: {a.aiResult}</p>}<p style={{ marginTop: '6px', fontWeight: 'bold', color: reminder.color }}>🔔 {reminder.text}</p></div>) })}
          </div>
        </div>
      ) : (
        <div style={{ padding: '40px', borderRadius: '16px', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(14px)', color: '#fff', textAlign: 'center' }}>
          <h1>Deadline Assign AI</h1>
          <p style={{ opacity: 0.85, marginBottom: '20px' }}>AI-powered academic deadline assistant</p>
          <button onClick={login} style={{ padding: '12px 20px', background: '#fff', color: '#764ba2', border: 'none', borderRadius: '10px', fontSize: '16px', cursor: 'pointer', fontWeight: '600' }}>Sign in with Google</button>
        </div>
      )}
    </div>
  );
}

export default App;
