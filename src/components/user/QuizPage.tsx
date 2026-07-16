import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabaseClient';
import { Course, Question } from '../../lib/types';
import { Clock, ChevronLeft, ChevronRight, AlertTriangle, CheckCircle2, XCircle, Trophy, RotateCcw, Home } from 'lucide-react';

interface QuizState {
    status: 'loading' | 'ready' | 'in-progress' | 'submitting' | 'completed';
    course: Course | null;
    questions: Question[];
    currentIndex: number;
    answers: Record<string, string>;
    timeRemaining: number;
    result: {
        score: number;
        total: number;
        passed: boolean;
        percentage: number;
    } | null;
}

export default function QuizPage() {
    const { courseId } = useParams<{ courseId: string }>();
    const { user } = useAuth();
    const navigate = useNavigate();
    const timerRef = useRef<number | null>(null);
    const [attemptId, setAttemptId] = useState<string | null>(null);

    const [quiz, setQuiz] = useState<QuizState>({
        status: 'loading',
        course: null,
        questions: [],
        currentIndex: 0,
        answers: {},
        timeRemaining: 0,
        result: null,
    });

    useEffect(() => {
        fetchQuizData();
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [courseId]);

    const fetchQuizData = async () => {
        if (!courseId) return;

        const { data: course } = await supabase
            .from('courses')
            .select('*')
            .eq('id', courseId)
            .single();

        const { data: questions } = await supabase
            .from('questions')
            .select('*')
            .eq('course_id', courseId);

        if (course && questions && questions.length > 0) {
            // Shuffle questions
            const shuffled = [...questions].sort(() => Math.random() - 0.5);
            setQuiz({
                status: 'ready',
                course,
                questions: shuffled,
                currentIndex: 0,
                answers: {},
                timeRemaining: course.duration_minutes * 60,
                result: null,
            });
        } else {
            setQuiz((prev) => ({ ...prev, status: 'ready', course, questions: questions || [] }));
        }
    };

    const startQuiz = async () => {
        if (!user || !courseId) return;

        // Create attempt record
        const { data: attempt } = await supabase
            .from('quiz_attempts')
            .insert({
                user_id: user.id,
                course_id: courseId,
                score: 0,
                total_questions: quiz.questions.length,
                passed: false,
                answers: [],
                started_at: new Date().toISOString(),
            })
            .select()
            .single();

        if (attempt) {
            setAttemptId(attempt.id);
        }

        setQuiz((prev) => ({ ...prev, status: 'in-progress' }));

        // Start timer
        timerRef.current = window.setInterval(() => {
            setQuiz((prev) => {
                if (prev.timeRemaining <= 1) {
                    if (timerRef.current) clearInterval(timerRef.current);
                    // Auto submit
                    submitQuiz(prev.answers, prev.questions, prev.course!);
                    return { ...prev, timeRemaining: 0, status: 'submitting' };
                }
                return { ...prev, timeRemaining: prev.timeRemaining - 1 };
            });
        }, 1000);
    };

    const selectAnswer = (questionId: string, answer: string) => {
        setQuiz((prev) => ({
            ...prev,
            answers: { ...prev.answers, [questionId]: answer },
        }));
    };

    const submitQuiz = useCallback(
        async (answers: Record<string, string>, questions: Question[], course: Course) => {
            if (!user || !courseId) return;
            if (timerRef.current) clearInterval(timerRef.current);

            const answerRecords = questions.map((q) => ({
                question_id: q.id,
                selected_answer: answers[q.id] || '',
                correct_answer: q.correct_answer,
                is_correct: answers[q.id] === q.correct_answer,
            }));

            const score = answerRecords.filter((a) => a.is_correct).length;
            const total = questions.length;
            const percentage = Math.round((score / total) * 100);
            const passed = percentage >= course.passing_score;

            // Update attempt
            if (attemptId) {
                await supabase
                    .from('quiz_attempts')
                    .update({
                        score,
                        total_questions: total,
                        passed,
                        answers: answerRecords,
                        completed_at: new Date().toISOString(),
                    })
                    .eq('id', attemptId);
            }

            setQuiz((prev) => ({
                ...prev,
                status: 'completed',
                result: { score, total, passed, percentage },
            }));
        },
        [user, courseId, attemptId]
    );

    const handleSubmit = () => {
        if (quiz.course) {
            setQuiz((prev) => ({ ...prev, status: 'submitting' }));
            submitQuiz(quiz.answers, quiz.questions, quiz.course);
        }
    };

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const getTimeColor = () => {
        if (quiz.timeRemaining <= 60) return 'text-red-400 animate-pulse';
        if (quiz.timeRemaining <= 300) return 'text-amber-400';
        return 'text-green-400';
    };

    // Loading state
    if (quiz.status === 'loading') {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
            </div>
        );
    }

    // No questions
    if (quiz.status === 'ready' && quiz.questions.length === 0) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="text-center bg-white/5 border border-white/10 rounded-2xl p-10 max-w-md">
                    <AlertTriangle className="w-16 h-16 text-amber-400 mx-auto mb-4" />
                    <h2 className="text-xl font-bold text-white mb-2">No Questions Yet</h2>
                    <p className="text-purple-200/60 mb-6">
                        This course doesn't have any questions yet. Please check back later.
                    </p>
                    <button
                        onClick={() => navigate('/app/dashboard')}
                        className="px-6 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-medium hover:from-violet-500 hover:to-purple-500 transition-all"
                    >
                        Back to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    // Ready to start
    if (quiz.status === 'ready') {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="text-center bg-white/5 border border-white/10 rounded-2xl p-10 max-w-lg">
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg shadow-purple-500/30 mb-6">
                        <Trophy className="w-10 h-10 text-white" />
                    </div>
                    <h2 className="text-2xl font-bold text-white mb-2">{quiz.course?.title}</h2>
                    {quiz.course?.description && (
                        <p className="text-purple-200/60 mb-6">{quiz.course.description}</p>
                    )}

                    <div className="flex items-center justify-center gap-6 mb-8 text-sm">
                        <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center">
                            <p className="text-2xl font-bold text-white">{quiz.questions.length}</p>
                            <p className="text-purple-200/50">Questions</p>
                        </div>
                        <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center">
                            <p className="text-2xl font-bold text-white">{quiz.course?.duration_minutes}</p>
                            <p className="text-purple-200/50">Minutes</p>
                        </div>
                        <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center">
                            <p className="text-2xl font-bold text-white">{quiz.course?.passing_score}%</p>
                            <p className="text-purple-200/50">To Pass</p>
                        </div>
                    </div>

                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 mb-6">
                        <div className="flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                            <div className="text-left">
                                <p className="text-amber-200 text-sm font-medium">Important</p>
                                <p className="text-amber-200/70 text-sm">
                                    The quiz will auto-submit when the timer runs out. Make sure you have a stable connection.
                                </p>
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={startQuiz}
                        className="px-8 py-3 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-semibold hover:from-violet-500 hover:to-purple-500 shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 transition-all duration-300 text-lg"
                    >
                        Start Quiz
                    </button>
                </div>
            </div>
        );
    }

    // Completed / Results
    if (quiz.status === 'completed' && quiz.result) {
        const { score, total, passed, percentage } = quiz.result;
        return (
            <div className="flex items-center justify-center h-full">
                <div className="text-center bg-white/5 border border-white/10 rounded-2xl p-10 max-w-lg w-full">
                    <div
                        className={`inline-flex items-center justify-center w-20 h-20 rounded-full mb-6 ${passed ? 'bg-green-500/20' : 'bg-red-500/20'
                            }`}
                    >
                        {passed ? (
                            <Trophy className="w-10 h-10 text-green-400" />
                        ) : (
                            <XCircle className="w-10 h-10 text-red-400" />
                        )}
                    </div>

                    <h2 className="text-2xl font-bold text-white mb-2">
                        {passed ? 'Congratulations! 🎉' : 'Keep Trying! 💪'}
                    </h2>
                    <p className="text-purple-200/60 mb-8">
                        {passed
                            ? 'You have successfully passed this quiz!'
                            : `You need ${quiz.course?.passing_score}% to pass. Try again!`}
                    </p>

                    <div className="relative w-40 h-40 mx-auto mb-8">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                            <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8" />
                            <circle
                                cx="50"
                                cy="50"
                                r="40"
                                fill="none"
                                stroke={passed ? '#22c55e' : '#ef4444'}
                                strokeWidth="8"
                                strokeDasharray={`${percentage * 2.51} 251`}
                                strokeLinecap="round"
                                className="transition-all duration-1000"
                            />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                            <div>
                                <p className={`text-3xl font-bold ${passed ? 'text-green-400' : 'text-red-400'}`}>
                                    {percentage}%
                                </p>
                                <p className="text-xs text-purple-200/50">
                                    {score}/{total}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center justify-center gap-4">
                        <button
                            onClick={() => navigate('/app/dashboard')}
                            className="px-6 py-2.5 bg-white/10 border border-white/10 text-white rounded-xl font-medium hover:bg-white/20 transition-all flex items-center gap-2"
                        >
                            <Home className="w-4 h-4" />
                            Dashboard
                        </button>
                        <button
                            onClick={() => {
                                fetchQuizData();
                                setAttemptId(null);
                            }}
                            className="px-6 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-medium hover:from-violet-500 hover:to-purple-500 transition-all flex items-center gap-2"
                        >
                            <RotateCcw className="w-4 h-4" />
                            Try Again
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // In progress / Submitting
    const currentQuestion = quiz.questions[quiz.currentIndex];
    const answeredCount = Object.keys(quiz.answers).length;
    const progress = ((quiz.currentIndex + 1) / quiz.questions.length) * 100;

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            {/* Timer & Progress Header */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                    <div>
                        <h2 className="text-lg font-semibold text-white">{quiz.course?.title}</h2>
                        <p className="text-sm text-purple-200/50">
                            Question {quiz.currentIndex + 1} of {quiz.questions.length} • {answeredCount} answered
                        </p>
                    </div>
                    <div className={`flex items-center gap-2 text-lg font-mono font-bold ${getTimeColor()}`}>
                        <Clock className="w-5 h-5" />
                        {formatTime(quiz.timeRemaining)}
                    </div>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-gradient-to-r from-violet-500 to-purple-500 rounded-full transition-all duration-300"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            </div>

            {/* Question Card */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
                <div className="mb-6">
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-medium mb-3">
                        Question {quiz.currentIndex + 1}
                    </span>
                    <h3 className="text-xl text-white font-medium leading-relaxed">{currentQuestion.question_text}</h3>
                </div>

                <div className="space-y-3">
                    {(['A', 'B', 'C', 'D'] as const).map((option) => {
                        const optionKey = `option_${option.toLowerCase()}` as keyof Question;
                        const isSelected = quiz.answers[currentQuestion.id] === option;

                        return (
                            <button
                                key={option}
                                onClick={() => selectAnswer(currentQuestion.id, option)}
                                disabled={quiz.status === 'submitting'}
                                className={`w-full text-left p-4 rounded-xl border transition-all duration-200 flex items-center gap-4 ${isSelected
                                    ? 'bg-purple-500/20 border-purple-500/50 text-white'
                                    : 'bg-white/5 border-white/10 text-purple-200/70 hover:bg-white/10 hover:border-white/20'
                                    }`}
                            >
                                <span
                                    className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${isSelected
                                        ? 'bg-purple-500 text-white'
                                        : 'bg-white/10 text-purple-200/50'
                                        }`}
                                >
                                    {option}
                                </span>
                                <span>{currentQuestion[optionKey] as string}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Navigation */}
            <div className="flex items-center justify-between">
                <button
                    onClick={() => setQuiz((prev) => ({ ...prev, currentIndex: prev.currentIndex - 1 }))}
                    disabled={quiz.currentIndex === 0}
                    className="px-5 py-2.5 bg-white/10 border border-white/10 text-white rounded-xl font-medium hover:bg-white/20 transition-all flex items-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                </button>

                {/* Question dots */}
                <div className="hidden md:flex items-center gap-1.5 flex-wrap justify-center max-w-md">
                    {quiz.questions.map((q, i) => (
                        <button
                            key={q.id}
                            onClick={() => setQuiz((prev) => ({ ...prev, currentIndex: i }))}
                            className={`w-3 h-3 rounded-full transition-all ${i === quiz.currentIndex
                                ? 'bg-purple-500 scale-125'
                                : quiz.answers[q.id]
                                    ? 'bg-green-500/60'
                                    : 'bg-white/20'
                                }`}
                        />
                    ))}
                </div>

                {quiz.currentIndex < quiz.questions.length - 1 ? (
                    <button
                        onClick={() => setQuiz((prev) => ({ ...prev, currentIndex: prev.currentIndex + 1 }))}
                        className="px-5 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-medium hover:from-violet-500 hover:to-purple-500 transition-all flex items-center gap-2"
                    >
                        Next
                        <ChevronRight className="w-4 h-4" />
                    </button>
                ) : (
                    <button
                        onClick={handleSubmit}
                        disabled={quiz.status === 'submitting'}
                        className="px-5 py-2.5 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-medium hover:from-green-500 hover:to-emerald-500 transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                        {quiz.status === 'submitting' ? (
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <>
                                <CheckCircle2 className="w-4 h-4" />
                                Submit Quiz
                            </>
                        )}
                    </button>
                )}
            </div>
        </div>
    );
}
