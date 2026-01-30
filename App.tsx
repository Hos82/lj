
import React, { useState, useEffect } from 'react';
import { AppView, User, UserRole, Group, Exam } from './types';
import { supabase } from './components/services/supabaseClient';
import Login from './components/Login';
import { Register } from './components/Register';
import Dashboard from './components/Dashboard';
import GroupsList from './components/GroupsList';
import AdminPanel from './components/AdminPanel';
import ExamCreator from './components/ExamCreator';
import QuizTaker from './components/QuizTaker';
import ProfileEditor from './components/ProfileEditor';
import ImageEditor from './components/ImageEditor';

const App: React.FC = () => {
  const [view, setView] = useState<AppView>(AppView.LOGIN);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [groupExams, setGroupExams] = useState<Exam[]>([]);
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchingExams, setFetchingExams] = useState(false);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (session && session.user) {
          const { data: profile } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
          if (profile) {
            setCurrentUser({
              id: session.user.id,
              username: profile.username,
              role: profile.role as UserRole,
              avatar: profile.avatar_url,
              isVerified: profile.is_verified,
              joinedGroups: []
            });
            setView(AppView.DASHBOARD);
          }
        }
      } catch (err) { console.error(err); } finally { setLoading(false); }
    };
    checkSession();
  }, []);

  // جلب الاختبارات عند فتح مجموعة
  useEffect(() => {
    if (view === AppView.GROUP_DETAIL && selectedGroup) {
      fetchExamsForGroup(selectedGroup.id);
    }
  }, [view, selectedGroup]);

  const fetchExamsForGroup = async (groupId: string) => {
    setFetchingExams(true);
    const { data, error } = await supabase
      .from('exams')
      .select('*')
      .eq('group_id', groupId)
      .order('created_at', { ascending: false });
    
    if (!error && data) {
      const mapped: Exam[] = data.map(d => ({
        id: d.id,
        groupId: d.group_id,
        title: d.title,
        questions: d.questions,
        creatorId: d.creator_id
      }));
      setGroupExams(mapped);
    }
    setFetchingExams(false);
  };

  const handleLogout = async () => { await supabase.auth.signOut(); };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-slate-500 font-bold">جاري تحميل المنصة...</p>
        </div>
      </div>
    );
  }

  const renderView = () => {
    if (!currentUser) {
      if (view === AppView.REGISTER) return <Register onRegister={(u) => { setCurrentUser(u); setView(AppView.DASHBOARD); }} onBack={() => setView(AppView.LOGIN)} />;
      return <Login onLogin={(u) => { setCurrentUser(u); setView(AppView.DASHBOARD); }} onGoToRegister={() => setView(AppView.REGISTER)} />;
    }

    switch (view) {
      case AppView.DASHBOARD:
        return <Dashboard user={currentUser} onNavigate={setView} onOpenGroup={() => {}} />;
      case AppView.GROUPS:
        return (
          <GroupsList 
            user={currentUser} 
            onBack={() => setView(AppView.DASHBOARD)} 
            onJoinGroup={(g, manageMode) => {
              setSelectedGroup(g);
              if (manageMode) setView(AppView.EXAM_CREATOR);
              else setView(AppView.GROUP_DETAIL);
            }} 
          />
        );
      case AppView.GROUP_DETAIL:
        return (
          <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
             <div className="flex justify-between items-center flex-row-reverse">
                <div className="text-right">
                  <h2 className="text-4xl font-black text-slate-900">{selectedGroup?.name}</h2>
                  <p className="text-slate-500 mt-1">{selectedGroup?.description}</p>
                </div>
                <button onClick={() => setView(AppView.GROUPS)} className="px-5 py-2.5 bg-white rounded-2xl shadow-sm border border-slate-100 font-bold hover:bg-slate-50 transition-all flex items-center gap-2">
                  <span>&rarr;</span> عودة للمجموعات
                </button>
             </div>

             <div className="bg-white p-10 rounded-[2.5rem] shadow-sm border border-slate-100 text-right">
                <div className="flex justify-between items-center mb-8 flex-row-reverse">
                  <h3 className="text-2xl font-black text-indigo-900">الاختبارات المتوفرة</h3>
                  {(currentUser.role !== UserRole.USER || selectedGroup?.creatorId === currentUser.id) && (
                    <button 
                      onClick={() => setView(AppView.EXAM_CREATOR)}
                      className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100"
                    >+ إضافة اختبار</button>
                  )}
                </div>

                {fetchingExams ? (
                  <div className="py-20 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
                    <p className="text-slate-400 mt-4 font-bold">جاري جلب الاختبارات...</p>
                  </div>
                ) : groupExams.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4">
                    {groupExams.map(exam => (
                      <div key={exam.id} className="p-6 bg-slate-50 rounded-3xl border border-slate-100 flex justify-between items-center flex-row-reverse hover:border-indigo-200 transition-all group">
                        <div className="text-right">
                          <h4 className="font-black text-xl text-slate-800">{exam.title}</h4>
                          <p className="text-slate-400 text-sm mt-1">عدد الأسئلة: {exam.questions.length}</p>
                        </div>
                        <button 
                          onClick={() => { setActiveExam(exam); setView(AppView.EXAM_TAKER); }}
                          className="bg-white text-indigo-600 px-8 py-3 rounded-2xl font-bold shadow-sm border border-indigo-100 group-hover:bg-indigo-600 group-hover:text-white transition-all"
                        >ابدأ الاختبار الآن</button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-20 text-center bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200">
                    <div className="text-5xl mb-4">📝</div>
                    <p className="text-slate-400 font-bold text-lg">لا توجد اختبارات منشورة في هذه المجموعة حالياً.</p>
                  </div>
                )}
             </div>
          </div>
        );
      case AppView.EXAM_CREATOR:
        return selectedGroup ? <ExamCreator group={selectedGroup} user={currentUser} onBack={() => setView(AppView.GROUP_DETAIL)} /> : null;
      case AppView.EXAM_TAKER:
        return activeExam ? <QuizTaker exam={activeExam} user={currentUser} onBack={() => setView(AppView.GROUP_DETAIL)} /> : null;
      case AppView.ADMIN_PANEL:
        return <AdminPanel onBack={() => setView(AppView.DASHBOARD)} />;
      case AppView.PROFILE:
        return <ProfileEditor user={currentUser} onUpdate={setCurrentUser} onBack={() => setView(AppView.DASHBOARD)} />;
      case AppView.IMAGE_EDITOR:
        return <ImageEditor onBack={() => setView(AppView.DASHBOARD)} />;
      default:
        return <Dashboard user={currentUser} onNavigate={setView} onOpenGroup={() => {}} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <nav className="bg-white border-b border-slate-100 px-6 py-4 flex justify-between items-center sticky top-0 z-40 flex-row-reverse">
        <div className="flex items-center gap-4 flex-row-reverse">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-black text-xl">S</div>
          <span className="text-xl font-black text-slate-900 hidden sm:inline">StudyGenius</span>
        </div>
        {currentUser && (
          <div className="flex items-center gap-6 flex-row-reverse">
             <button onClick={() => setView(AppView.DASHBOARD)} className="text-slate-500 font-bold hover:text-indigo-600 transition-colors">الرئيسية</button>
             <button onClick={() => setView(AppView.GROUPS)} className="text-slate-500 font-bold hover:text-indigo-600 transition-colors">المجموعات</button>
             <div className="h-6 w-px bg-slate-200"></div>
             <div className="flex items-center gap-3 cursor-pointer" onClick={() => setView(AppView.PROFILE)}>
                <img src={currentUser.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser.username}`} className="w-8 h-8 rounded-lg shadow-sm" alt="Avatar" />
                <span className="text-sm font-bold text-slate-700 hidden sm:inline">{currentUser.username}</span>
             </div>
             <button onClick={handleLogout} className="bg-slate-50 text-slate-500 p-2 rounded-lg hover:bg-red-50 hover:text-red-500 transition-all"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg></button>
          </div>
        )}
      </nav>
      <main className="flex-1 p-6 md:p-10">{renderView()}</main>
      <footer className="p-10 text-center text-slate-400 text-sm font-bold border-t border-slate-100 bg-white">
        &copy; {new Date().getFullYear()} StudyGenius - منصة الاختبارات الآمنة
      </footer>
    </div>
  );
};

export default App;
