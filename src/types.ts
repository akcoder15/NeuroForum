export interface User {
  user_id: string;
  username: string;
  email: string;
  password_hash: string;
  created_at: string;
  communication_bio?: string;
  trust_level: number;
}

export interface UserAccessibilitySettings {
  user_id: string;
  theme_mode: 'pastel_cream' | 'dark_charcoal' | 'high_contrast';
  font_style: 'system_sans' | 'open_dyslexic' | 'bionic_reading';
  disable_animations: boolean;
  enable_pagination: boolean;
  revealed_thread_ids?: string[];
}

export interface Category {
  category_id: string;
  title: string;
  description: string;
  slug: string;
}

export interface Thread {
  thread_id: string;
  category_id: string;
  creator_id: string;
  title: string;
  created_at: string;
  is_pinned: boolean;
  content_warning_tag: string | null;
  // Join fields populated on retrieval
  creator_username?: string;
  creator_trust_level?: number;
  creator_bio?: string;
}

export interface Post {
  post_id: string;
  thread_id: string;
  author_id: string;
  parent_id: string | null;
  raw_content: string;
  created_at: string;
  // Join fields populated on retrieval
  author_username?: string;
  author_trust_level?: number;
  author_bio?: string;
}
