import {
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Chip,
	IconButton,
	Typography,
	Box,
} from '@mui/material';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import LockOpenOutlinedIcon from '@mui/icons-material/LockOpenOutlined';
import { Tooltip } from '@shared/ui/tooltip';
import type { Courier } from '../types';
import { MOVEMENT_LABEL } from '../types';

function formatDateTime(iso: string) {
	return new Date(iso).toLocaleString('ru-RU', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	});
}

interface Props {
	couriers: Courier[];
	onToggleBlock: (courier: Courier) => void;
	blockPending?: boolean;
}

export function CouriersTable({
	couriers,
	onToggleBlock,
	blockPending,
}: Props) {
	return (
		<TableContainer>
			<Table>
				<TableHead>
					<TableRow>
						<TableCell>ID</TableCell>
						<TableCell>User ID</TableCell>
						<TableCell>Тип</TableCell>
						<TableCell>Радиус</TableCell>
						<TableCell>Геолокация</TableCell>
						<TableCell>Статус</TableCell>
						<TableCell align='right'>Действия</TableCell>
					</TableRow>
				</TableHead>
				<TableBody>
					{couriers.map((courier) => (
						<TableRow key={courier.id} hover>
							<TableCell>
								<Typography variant='body2' fontWeight={600}>
									#{courier.id}
								</Typography>
							</TableCell>
							<TableCell>
								<Typography
									variant='body2'
									color='text.secondary'
								>
									{courier.user_id}
								</Typography>
							</TableCell>
							<TableCell>
								<Typography
									variant='body2'
									color='text.secondary'
								>
									{courier.type_movement
										? MOVEMENT_LABEL[courier.type_movement]
										: '—'}
								</Typography>
							</TableCell>
							<TableCell>
								<Typography
									variant='body2'
									color='text.secondary'
								>
									{courier.radius_km} км
								</Typography>
							</TableCell>
							<TableCell>
								{courier.current_latitude != null ? (
									<Box>
										<Chip
											label='Онлайн'
											size='small'
											color='success'
											sx={{ height: 20, fontSize: 11 }}
										/>
										{courier.location_updated_at && (
											<Typography
												variant='caption'
												color='text.secondary'
												sx={{
													display: 'block',
													mt: 0.25,
												}}
											>
												{formatDateTime(
													courier.location_updated_at
												)}
											</Typography>
										)}
									</Box>
								) : (
									<Chip
										label='Оффлайн'
										size='small'
										color='default'
										sx={{ height: 20, fontSize: 11 }}
									/>
								)}
							</TableCell>
							<TableCell>
								<Chip
									label={
										courier.is_blocked
											? 'Заблокирован'
											: 'Активен'
									}
									size='small'
									color={
										courier.is_blocked
											? 'error'
											: 'success'
									}
								/>
							</TableCell>
							<TableCell align='right'>
								<Tooltip
									content={
										courier.is_blocked
											? 'Разблокировать'
											: 'Заблокировать'
									}
								>
									<IconButton
										size='small'
										disabled={blockPending}
										onClick={() =>
											onToggleBlock(courier)
										}
										sx={{
											color: courier.is_blocked
												? 'success.main'
												: 'warning.main',
										}}
									>
										{courier.is_blocked ? (
											<LockOpenOutlinedIcon fontSize='small' />
										) : (
											<BlockOutlinedIcon fontSize='small' />
										)}
									</IconButton>
								</Tooltip>
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</TableContainer>
	);
}
