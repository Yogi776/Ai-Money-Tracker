import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AssistantService } from './assistant.service.js';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator.js';

@ApiTags('Assistant')
@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistantService: AssistantService) {}

  @Get('conversations')
  @ApiOperation({ summary: 'Get all conversations' })
  @ApiResponse({ status: 200, description: 'List of conversations' })
  getConversations(@CurrentUser() user: RequestUser) {
    return this.assistantService.getConversations(user.id);
  }

  @Post('conversations')
  @ApiOperation({ summary: 'Create a new conversation' })
  @ApiResponse({ status: 201, description: 'Conversation created' })
  createConversation(
    @CurrentUser() user: RequestUser,
    @Body('title') title?: string,
  ) {
    return this.assistantService.createConversation(user.id, title);
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Get messages for a conversation' })
  @ApiResponse({ status: 200, description: 'List of messages' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  getMessages(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
  ) {
    return this.assistantService.getMessages(user.id, id);
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Send a message in a conversation' })
  @ApiResponse({ status: 201, description: 'Message sent' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  sendMessage(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body('role') role: 'user' | 'assistant' | 'system' | 'tool',
    @Body('content') content: unknown,
  ) {
    return this.assistantService.sendMessage(user.id, id, role, content);
  }
}
