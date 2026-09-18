import { Injectable, inject } from '@angular/core';
import { ApiService } from '../core/services/api.service';
import { Observable } from 'rxjs';

export interface ChatResponse {
  reply: string;
  sessionId?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private api = inject(ApiService);

  sendMessage(message: string, sessionId?: string): Observable<ChatResponse> {
    return this.api.post<ChatResponse>('chat/message', { message, sessionId });
  }
}
