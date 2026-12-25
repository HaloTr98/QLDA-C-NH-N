/**
 * Security Rule Verification Suite — Dirty Dozen Matrix
 * Documents and validates expected PERMISSION_DENIED outcomes against firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  guardEnforced: string;
}

export const DIRTY_DOZEN_SECURITY_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read',
    operation: 'get',
    path: '/users/uid1/mediaJobs/job1',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'isVerifiedOwner(userId)',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/uid1/mediaJobs/job1',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Cross-Tenant Read',
    operation: 'get',
    path: '/users/uid1/mediaJobs/job1',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'request.auth.uid == userId && existing().ownerId == request.auth.uid',
  },
  {
    id: 4,
    name: 'Cross-Tenant List',
    operation: 'list',
    path: '/users/uid1/mediaJobs',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'isVerifiedOwner(userId) && resource.data.ownerId == request.auth.uid',
  },
  {
    id: 5,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/users/uid1/mediaJobs/job1',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'isValidMediaJob(incoming(), userId) -> data.ownerId == request.auth.uid',
  },
  {
    id: 6,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: '/users/uid1/mediaJobs/job1',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'data.keys().hasAll([...]) && data.keys().hasOnly([...])',
  },
  {
    id: 7,
    name: 'ID Poisoning',
    operation: 'create',
    path: '/users/uid1/mediaJobs/invalid$id',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'isValidId(jobId)',
  },
  {
    id: 8,
    name: 'Oversized String Exhaustion',
    operation: 'create',
    path: '/users/uid1/mediaJobs/job1',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'data.name.size() >= 1 && data.name.size() <= 200',
  },
  {
    id: 9,
    name: 'Invalid Status Enum',
    operation: 'update',
    path: '/users/uid1/mediaJobs/job1',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'isValidJobStatus(data.status)',
  },
  {
    id: 10,
    name: 'Immutable Field Tampering',
    operation: 'update',
    path: '/users/uid1/mediaJobs/job1',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'incoming().ownerId == existing().ownerId && incoming().createdAt == existing().createdAt',
  },
  {
    id: 11,
    name: 'Client-Forged Timestamp',
    operation: 'create',
    path: '/users/uid1/mediaJobs/job1',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 12,
    name: 'Type/Value Poisoning on Update',
    operation: 'update',
    path: '/users/uid1/mediaJobs/job1',
    expected: 'PERMISSION_DENIED',
    guardEnforced: 'isValidMediaJob(incoming(), userId) wraps allow update',
  },
];
