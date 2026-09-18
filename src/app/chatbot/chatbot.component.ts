import { Component, inject, signal, ElementRef, ViewChild, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatService } from './chat.service';

interface ChatMessage {
  text: string;
  isUser: boolean;
}

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chatbot.component.html',
  styleUrls: ['./chatbot.component.scss']
})
export class ChatbotComponent implements AfterViewChecked {
  private chatService = inject(ChatService);
  
  isOpen = signal(false);
  isTyping = signal(false);
  newMessage = signal('');
  messages = signal<ChatMessage[]>([
    { text: 'Hello Admin! How can I assist you with the ERP today?', isUser: false }
  ]);
  sessionId = signal<string | undefined>(undefined);

  @ViewChild('scrollContainer') private scrollContainer!: ElementRef;

  toggleChat() {
    this.isOpen.update(v => !v);
  }

  ngAfterViewChecked() {
    this.scrollToBottom();
  }

  private scrollToBottom(): void {
    try {
      if (this.scrollContainer) {
        this.scrollContainer.nativeElement.scrollTop = this.scrollContainer.nativeElement.scrollHeight;
      }
    } catch(err) { }
  }

  sendMessage() {
    const text = this.newMessage().trim();
    if (!text) return;

    this.messages.update(m => [...m, { text, isUser: true }]);
    this.newMessage.set('');
    this.isTyping.set(true);

    this.chatService.sendMessage(text, this.sessionId()).subscribe({
      next: (res) => {
        this.messages.update(m => [...m, { text: res.reply, isUser: false }]);
        if (res.sessionId) this.sessionId.set(res.sessionId);
        this.isTyping.set(false);
      },
      error: (err) => {
        const errorMsg = err.error?.error || 'Sorry, I encountered an error connecting to the server.';
        this.messages.update(m => [...m, { text: `Error: ${errorMsg}`, isUser: false }]);
        this.isTyping.set(false);
      }
    });
  }
}
