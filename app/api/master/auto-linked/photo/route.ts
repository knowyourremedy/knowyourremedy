import { postLinkedPhoto } from '@/lib/master/linkedPhoto';

export async function POST(request: Request) {
  return postLinkedPhoto(request);
}
