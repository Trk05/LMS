export interface Profile {
    id: string;
    full_name: string;
    role: 'user' | 'admin';
    // Optional flags for admin controls (may be null/undefined if column not present)
    is_blocked?: boolean | null;
    is_deleted?: boolean | null;
    created_at: string;
    updated_at: string;
}

export interface Course {
    id: string;
    title: string;
    description: string;
    duration_minutes: number;
    passing_score: number;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface CourseAccess {
    id: string;
    user_id: string;
    course_id: string;
    granted_by: string | null;
    granted_at: string;
}

export interface Question {
    id: string;
    course_id: string;
    question_text: string;
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
    correct_answer: 'A' | 'B' | 'C' | 'D';
    explanation: string;
    attachment_url?: string | null;
    created_at: string;
}

export interface QuizAttempt {
    id: string;
    user_id: string;
    course_id: string;
    score: number;
    total_questions: number;
    passed: boolean;
    answers: AnswerRecord[];
    started_at: string;
    completed_at: string | null;
}

export interface AnswerRecord {
    question_id: string;
    selected_answer: string;
    correct_answer: string;
    is_correct: boolean;
}

export interface CourseWithAccess extends Course {
    course_access?: CourseAccess[];
    questions?: Question[];
    quiz_attempts?: QuizAttempt[];
}
