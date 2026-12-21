export interface DailyTaskDef {
  id: string;
  title: string;
  subtitle: string;
  activenessPoints: number;
  coinReward: number;
  iconName: 'CalendarCheck' | 'Mic' | 'Gift' | 'Sparkles';
  actionType: 'checkin' | 'room_10' | 'room_20' | 'room_30' | 'gift' | 'moment';
}

export const DAILY_TASKS_CONFIG: DailyTaskDef[] = [
  {
    id: 'task_daily_login',
    title: 'Daily Login',
    subtitle: 'Claim daily login check-in',
    activenessPoints: 10,
    coinReward: 200,
    iconName: 'CalendarCheck',
    actionType: 'checkin',
  },
  {
    id: 'task_room_10m',
    title: 'Spend 10 mins in Voice Room',
    subtitle: 'Stay active in any voice room for 10 minutes',
    activenessPoints: 10,
    coinReward: 50,
    iconName: 'Mic',
    actionType: 'room_10',
  },
  {
    id: 'task_room_20m',
    title: 'Spend 20 mins in Voice Room',
    subtitle: 'Stay active in any voice room for 20 minutes',
    activenessPoints: 10,
    coinReward: 100,
    iconName: 'Mic',
    actionType: 'room_20',
  },
  {
    id: 'task_room_30m',
    title: 'Spend 30 mins in Voice Room',
    subtitle: 'Stay active in any voice room for 30 minutes',
    activenessPoints: 30,
    coinReward: 0,
    iconName: 'Mic',
    actionType: 'room_30',
  },
  {
    id: 'task_gift_anyone',
    title: 'Gift Anyone',
    subtitle: 'Send a gift to any user in room or lounge',
    activenessPoints: 20,
    coinReward: 0,
    iconName: 'Gift',
    actionType: 'gift',
  },
  {
    id: 'task_share_moment',
    title: 'Share a Moment',
    subtitle: 'Post a vibe update on your profile',
    activenessPoints: 20,
    coinReward: 0,
    iconName: 'Sparkles',
    actionType: 'moment',
  },
];
