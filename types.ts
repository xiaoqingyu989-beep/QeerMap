export type Orientation = 
  | 'Gay' 
  | 'Lesbian' 
  | 'Bisexual' 
  | 'Transgender' 
  | 'Queer' 
  | 'Non-binary' 
  | 'Pansexual' 
  | 'Asexual' 
  | 'Other'
  | 'All';

export interface Story {
  id: string;
  content: string;
  location: {
    lat: number;
    lng: number;
    address?: string;
  };
  orientation: Orientation;
  authorId: string;
  createdAt: any; // Firestore Timestamp
  likesCount: number;
  commentsCount: number;
  status?: 'pending' | 'approved' | 'rejected';
}

export interface Comment {
  id: string;
  storyId: string;
  content: string;
  authorId: string;
  createdAt: any;
}

export interface Conversation {
  id: string;
  participants: string[]; // [uid1, uid2]
  lastMessageAt: any;
  unreadCount: Record<string, number>;
  revealed: Record<string, boolean>; // Whether participant has revealed their profile
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: any;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  bio: string;
  orientation: Orientation;
  photoURL?: string;
}
